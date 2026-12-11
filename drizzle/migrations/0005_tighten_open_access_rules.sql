CREATE OR REPLACE FUNCTION public.is_school_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role <> 'murid')
$$;
REVOKE EXECUTE ON FUNCTION public.is_school_staff(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_school_staff(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_accessible_rombel_ids(_user_id uuid)
RETURNS uuid[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(array_agg(DISTINCT rombel_id), ARRAY[]::uuid[])
  FROM (
    SELECT ur.rombel_id FROM public.user_rombel ur WHERE ur.user_id = _user_id
    UNION
    SELECT r.id FROM public.rombel r JOIN public.profiles p ON p.id = _user_id
    WHERE p.nip IS NOT NULL AND p.nip <> '' AND r.wali_kelas_nip = p.nip
  ) allowed
  WHERE _user_id = auth.uid() OR public.is_admin(auth.uid()) OR auth.role() = 'service_role'
$$;
REVOKE EXECUTE ON FUNCTION public.get_accessible_rombel_ids(uuid) FROM PUBLIC, anon;

DROP POLICY IF EXISTS attendance_records_any_auth_insert ON public.attendance_records;
DROP POLICY IF EXISTS attendance_records_any_auth_update ON public.attendance_records;
CREATE POLICY attendance_records_staff_insert ON public.attendance_records FOR INSERT TO authenticated WITH CHECK (public.is_school_staff((select auth.uid())) AND created_by = (select auth.uid()));
CREATE POLICY attendance_records_staff_update ON public.attendance_records FOR UPDATE TO authenticated USING (public.is_school_staff((select auth.uid()))) WITH CHECK (public.is_school_staff((select auth.uid())));

DROP POLICY IF EXISTS attendance_details_any_auth_insert ON public.attendance_details;
DROP POLICY IF EXISTS attendance_details_any_auth_update ON public.attendance_details;
DROP POLICY IF EXISTS attendance_details_any_auth_delete ON public.attendance_details;
CREATE POLICY attendance_details_staff_insert ON public.attendance_details FOR INSERT TO authenticated WITH CHECK (public.is_school_staff((select auth.uid())));
CREATE POLICY attendance_details_staff_update ON public.attendance_details FOR UPDATE TO authenticated USING (public.is_school_staff((select auth.uid()))) WITH CHECK (public.is_school_staff((select auth.uid())));
CREATE POLICY attendance_details_staff_delete ON public.attendance_details FOR DELETE TO authenticated USING (public.is_school_staff((select auth.uid())));

DROP POLICY IF EXISTS late_records_any_authenticated_insert ON public.late_records;
CREATE POLICY late_records_staff_insert ON public.late_records FOR INSERT TO authenticated WITH CHECK (public.is_school_staff((select auth.uid())) AND recorded_by = (select auth.uid()));

DROP POLICY IF EXISTS transfers_in_select ON public.student_transfers_in;
DROP POLICY IF EXISTS transfers_in_insert ON public.student_transfers_in;
DROP POLICY IF EXISTS transfers_in_update ON public.student_transfers_in;
DROP POLICY IF EXISTS transfers_in_delete ON public.student_transfers_in;
CREATE POLICY transfers_in_select ON public.student_transfers_in FOR SELECT TO authenticated USING (public.is_school_staff((select auth.uid())));
CREATE POLICY transfers_in_insert ON public.student_transfers_in FOR INSERT TO authenticated WITH CHECK (public.is_school_staff((select auth.uid())));
CREATE POLICY transfers_in_update ON public.student_transfers_in FOR UPDATE TO authenticated USING (public.is_school_staff((select auth.uid()))) WITH CHECK (public.is_school_staff((select auth.uid())));
CREATE POLICY transfers_in_delete ON public.student_transfers_in FOR DELETE TO authenticated USING (created_by = (select auth.uid()) OR public.is_admin((select auth.uid())));

DROP POLICY IF EXISTS "authenticated can read student identity logs" ON public.student_identity_logs;
CREATE POLICY "staff can read student identity logs" ON public.student_identity_logs FOR SELECT TO authenticated USING (public.is_school_staff((select auth.uid())));

DROP POLICY IF EXISTS kbm_laporan_select_authenticated ON public.kbm_laporan;
CREATE POLICY kbm_laporan_select_staff ON public.kbm_laporan FOR SELECT TO authenticated USING (created_by = (select auth.uid()) OR public.is_school_staff((select auth.uid())));

DROP POLICY IF EXISTS "Authenticated can read menu layouts" ON public.menu_layouts;
CREATE POLICY "Role holders can read menu layouts" ON public.menu_layouts FOR SELECT TO authenticated USING (public.is_staff((select auth.uid())));

DROP POLICY IF EXISTS "Authenticated can view tendik" ON public.tendik;
DROP POLICY IF EXISTS "Authenticated can insert tendik" ON public.tendik;
DROP POLICY IF EXISTS "Authenticated can update tendik" ON public.tendik;
DROP POLICY IF EXISTS "Authenticated can delete tendik" ON public.tendik;
CREATE POLICY "Staff can view tendik" ON public.tendik FOR SELECT TO authenticated USING (public.is_school_staff((select auth.uid())));
CREATE POLICY "Admins can insert tendik" ON public.tendik FOR INSERT TO authenticated WITH CHECK (public.is_admin((select auth.uid())));
CREATE POLICY "Admins can update tendik" ON public.tendik FOR UPDATE TO authenticated USING (public.is_admin((select auth.uid()))) WITH CHECK (public.is_admin((select auth.uid())));
CREATE POLICY "Admins can delete tendik" ON public.tendik FOR DELETE TO authenticated USING (public.is_admin((select auth.uid())));

DROP POLICY IF EXISTS "auth read promotions" ON public.student_promotions;
CREATE POLICY "staff read promotions" ON public.student_promotions FOR SELECT TO authenticated USING (public.is_school_staff((select auth.uid())));

DROP POLICY IF EXISTS berkas_pembelajaran_auth_select ON public.berkas_pembelajaran;
DROP POLICY IF EXISTS berkas_pembelajaran_auth_insert ON public.berkas_pembelajaran;
DROP POLICY IF EXISTS berkas_pembelajaran_auth_update ON public.berkas_pembelajaran;
CREATE POLICY berkas_pembelajaran_staff_select ON public.berkas_pembelajaran FOR SELECT TO authenticated USING (public.is_school_staff((select auth.uid())));
CREATE POLICY berkas_pembelajaran_staff_insert ON public.berkas_pembelajaran FOR INSERT TO authenticated WITH CHECK (public.is_school_staff((select auth.uid())));
CREATE POLICY berkas_pembelajaran_staff_update ON public.berkas_pembelajaran FOR UPDATE TO authenticated USING (public.is_school_staff((select auth.uid()))) WITH CHECK (public.is_school_staff((select auth.uid())));

-- Storage
DROP POLICY IF EXISTS "mutasi read auth" ON storage.objects;
DROP POLICY IF EXISTS "mutasi insert auth" ON storage.objects;
DROP POLICY IF EXISTS "mutasi update auth" ON storage.objects;
DROP POLICY IF EXISTS "mutasi delete auth" ON storage.objects;
CREATE POLICY "mutasi read staff" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'mutasi' AND public.is_school_staff((select auth.uid())));
CREATE POLICY "mutasi insert staff" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'mutasi' AND public.is_school_staff((select auth.uid())));
CREATE POLICY "mutasi update owner" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'mutasi' AND (owner = (select auth.uid()) OR public.is_admin((select auth.uid())))) WITH CHECK (bucket_id = 'mutasi' AND (owner = (select auth.uid()) OR public.is_admin((select auth.uid()))));
CREATE POLICY "mutasi delete owner" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'mutasi' AND (owner = (select auth.uid()) OR public.is_admin((select auth.uid()))));

DROP POLICY IF EXISTS spesimen_ttd_select ON storage.objects;
DROP POLICY IF EXISTS spesimen_ttd_insert ON storage.objects;
DROP POLICY IF EXISTS spesimen_ttd_update ON storage.objects;
DROP POLICY IF EXISTS spesimen_ttd_delete ON storage.objects;
CREATE POLICY spesimen_ttd_select ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'spesimen-ttd' AND public.is_school_staff((select auth.uid())));
CREATE POLICY spesimen_ttd_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'spesimen-ttd' AND public.is_admin((select auth.uid())));
CREATE POLICY spesimen_ttd_update ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'spesimen-ttd' AND public.is_admin((select auth.uid()))) WITH CHECK (bucket_id = 'spesimen-ttd' AND public.is_admin((select auth.uid())));
CREATE POLICY spesimen_ttd_delete ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'spesimen-ttd' AND public.is_admin((select auth.uid())));

DROP POLICY IF EXISTS berkas_pembelajaran_auth_select ON storage.objects;
DROP POLICY IF EXISTS berkas_pembelajaran_auth_insert ON storage.objects;
DROP POLICY IF EXISTS berkas_pembelajaran_auth_update ON storage.objects;
CREATE POLICY berkas_pembelajaran_staff_select ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'berkas-pembelajaran' AND public.is_school_staff((select auth.uid())));
CREATE POLICY berkas_pembelajaran_staff_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'berkas-pembelajaran' AND public.is_school_staff((select auth.uid())));
CREATE POLICY berkas_pembelajaran_owner_update ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'berkas-pembelajaran' AND (owner = (select auth.uid()) OR public.is_admin((select auth.uid())))) WITH CHECK (bucket_id = 'berkas-pembelajaran' AND (owner = (select auth.uid()) OR public.is_admin((select auth.uid()))));