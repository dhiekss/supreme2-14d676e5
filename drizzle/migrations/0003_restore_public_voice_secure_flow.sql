ALTER TABLE public.suara_publik ADD COLUMN IF NOT EXISTS is_published boolean NOT NULL DEFAULT false;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.suara_publik TO authenticated;
GRANT ALL ON public.suara_publik TO service_role;
REVOKE ALL ON public.suara_publik FROM anon;
ALTER TABLE public.suara_publik ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS suara_publik_auth_read ON public.suara_publik;
CREATE OR REPLACE FUNCTION public.submit_public_voice(p_name text, p_anonymous boolean, p_role text, p_category text, p_title text, p_body text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_token text;
BEGIN
 IF p_anonymous IS NULL OR p_role IS NULL OR p_role NOT IN ('Guru','Staff','Murid','Orang Tua','Masyarakat','Alumni') OR p_category IS NULL OR p_category NOT IN ('Saran','Kritik','Aspirasi','Masukan','Harapan') OR p_title IS NULL OR length(trim(p_title)) NOT BETWEEN 3 AND 200 OR p_body IS NULL OR length(trim(p_body)) NOT BETWEEN 10 AND 5000 OR length(coalesce(p_name,'')) > 100 OR (NOT p_anonymous AND length(trim(coalesce(p_name,'')))=0) THEN RAISE EXCEPTION 'Isian suara publik tidak valid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext(trim(p_title)||trim(p_body)));
 IF EXISTS (SELECT 1 FROM public.suara_publik WHERE judul=trim(p_title) AND isi=trim(p_body) AND created_at > now()-interval '1 minute') THEN RAISE EXCEPTION 'Kiriman yang sama baru saja diterima. Tunggu sebentar sebelum mengirim kembali.'; END IF;
 v_token := replace(gen_random_uuid()::text,'-','');
 INSERT INTO public.suara_publik(token,nama_pengirim,is_anonymous,peran_pengirim,kategori,judul,isi,status,is_published) VALUES(v_token,CASE WHEN p_anonymous THEN NULL ELSE trim(p_name) END,p_anonymous,p_role,p_category,trim(p_title),trim(p_body),'menunggu',false);
 RETURN v_token;
END; $$;
CREATE OR REPLACE FUNCTION public.check_public_voice(p_token text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_result jsonb;
BEGIN
 IF p_token IS NULL OR p_token !~ '^[a-f0-9]{32}$' THEN RAISE EXCEPTION 'Token tidak valid'; END IF;
 SELECT jsonb_build_object('judul',judul,'isi',isi,'kategori',kategori,'status',status,'tanggapan_admin',tanggapan_admin,'created_at',created_at,'moderated_at',moderated_at) INTO v_result FROM public.suara_publik WHERE token=p_token LIMIT 1;
 RETURN v_result;
END; $$;
CREATE OR REPLACE FUNCTION public.list_published_voices(p_page integer DEFAULT 0) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_rows jsonb; v_count bigint;
BEGIN
 IF p_page IS NULL OR p_page < 0 OR p_page > 100000 THEN RAISE EXCEPTION 'Halaman tidak valid'; END IF;
 SELECT count(*) INTO v_count FROM public.suara_publik WHERE is_published=true;
 SELECT coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) INTO v_rows FROM (SELECT id,judul,isi,kategori,peran_pengirim,status,tanggapan_admin,created_at FROM public.suara_publik WHERE is_published=true ORDER BY created_at DESC,id DESC LIMIT 12 OFFSET p_page*12) t;
 RETURN jsonb_build_object('rows',v_rows,'count',v_count);
END; $$;
REVOKE ALL ON FUNCTION public.submit_public_voice(text,boolean,text,text,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.check_public_voice(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_published_voices(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_public_voice(text,boolean,text,text,text,text), public.check_public_voice(text), public.list_published_voices(integer) TO anon,authenticated;
CREATE INDEX IF NOT EXISTS suara_publik_token_lookup ON public.suara_publik(token);
CREATE INDEX IF NOT EXISTS suara_publik_published_date ON public.suara_publik(is_published,created_at DESC);