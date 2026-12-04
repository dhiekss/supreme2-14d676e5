CREATE UNIQUE INDEX IF NOT EXISTS suara_publik_short_token_unique ON public.suara_publik (token) WHERE length(token)=6;
CREATE OR REPLACE FUNCTION public.submit_public_voice(p_name text, p_anonymous boolean, p_role text, p_category text, p_title text, p_body text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_token text; v_random text; v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; v_i integer; v_attempt integer; v_id uuid;
BEGIN
 IF p_anonymous IS NULL OR p_role IS NULL OR p_role NOT IN ('Guru','Staff','Murid','Orang Tua','Masyarakat','Alumni') OR p_category IS NULL OR p_category NOT IN ('Saran','Kritik','Aspirasi','Masukan','Harapan') OR p_title IS NULL OR length(trim(p_title)) NOT BETWEEN 3 AND 200 OR p_body IS NULL OR length(trim(p_body)) NOT BETWEEN 10 AND 5000 OR length(coalesce(p_name,'')) > 100 OR (NOT p_anonymous AND length(trim(coalesce(p_name,'')))=0) THEN RAISE EXCEPTION 'Isian suara publik tidak valid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext(trim(p_title)||trim(p_body)));
 IF EXISTS (SELECT 1 FROM public.suara_publik WHERE judul=trim(p_title) AND isi=trim(p_body) AND created_at > now()-interval '1 minute') THEN RAISE EXCEPTION 'Kiriman yang sama baru saja diterima. Tunggu sebentar sebelum mengirim kembali.'; END IF;
 FOR v_attempt IN 1..20 LOOP
  v_random := replace(gen_random_uuid()::text,'-','');
  v_token := '';
  FOR v_i IN 0..5 LOOP
   v_token := v_token || substr(v_alphabet, (('x'||substr(v_random,v_i*2+1,2))::bit(8)::integer % length(v_alphabet))+1,1);
  END LOOP;
  INSERT INTO public.suara_publik(token,nama_pengirim,is_anonymous,peran_pengirim,kategori,judul,isi,status,is_published) VALUES(v_token,CASE WHEN p_anonymous THEN NULL ELSE trim(p_name) END,p_anonymous,p_role,p_category,trim(p_title),trim(p_body),'menunggu',false) ON CONFLICT DO NOTHING RETURNING id INTO v_id;
  IF v_id IS NOT NULL THEN RETURN v_token; END IF;
 END LOOP;
 RAISE EXCEPTION 'Kode belum dapat dibuat. Silakan coba kembali.';
END; $$;
CREATE OR REPLACE FUNCTION public.check_public_voice(p_token text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_result jsonb; v_token text := upper(trim(p_token));
BEGIN
 IF p_token IS NULL OR (v_token !~ '^[A-Z0-9]{6}$' AND v_token !~ '^[A-F0-9]{32}$') THEN RAISE EXCEPTION 'Token harus terdiri dari 6 karakter'; END IF;
 IF length(v_token)=32 THEN v_token := lower(v_token); END IF;
 SELECT jsonb_build_object('judul',judul,'isi',isi,'kategori',kategori,'status',status,'tanggapan_admin',tanggapan_admin,'created_at',created_at,'moderated_at',moderated_at) INTO v_result FROM public.suara_publik WHERE token=v_token LIMIT 1;
 RETURN v_result;
END; $$;
REVOKE ALL ON FUNCTION public.submit_public_voice(text,boolean,text,text,text,text), public.check_public_voice(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_public_voice(text,boolean,text,text,text,text), public.check_public_voice(text) TO anon,authenticated;