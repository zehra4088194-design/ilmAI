-- Isolated external past-paper archive: metadata and links only; no question or scoring data.
begin;
create table if not exists public.entry_past_papers (
  exam text not null check (exam in ('mdcat','ecat','nat')),
  body text not null check (length(body) between 1 and 80),
  year integer not null check (year between 2000 and 2100),
  version text not null check (length(version) between 1 and 20),
  source_group text not null,
  question_count integer check (question_count between 1 and 1000),
  expected_count integer check (expected_count between 1 and 1000),
  distinct_group_count integer check (distinct_group_count between 1 and 1000),
  pages integer check (pages > 0),
  paper_url text not null check (paper_url ~ '^https://[^ ]+$'),
  key_url text check (key_url ~ '^https://[^ ]+$'),
  key_status text not null check (key_status in ('verified','unavailable')),
  source_type text not null check (source_type in ('official','reviewed_scan','partial_scan','official_demo','official_pattern','reconstruction','external_archive')),
  syllabus text not null check (syllabus in ('current','legacy','unverified')),
  verification_note text not null,
  paper_sha256 text check (paper_sha256 ~ '^[a-f0-9]{64}$'),
  key_sha256 text check (key_sha256 ~ '^[a-f0-9]{64}$'),
  primary key(exam,body,year,version),
  check (question_count is null or question_count <= expected_count),
  check ((key_status = 'verified' and key_url is not null and key_sha256 is not null) or (key_status = 'unavailable' and key_url is null)),
  check (source_type not in ('partial_scan','official_demo','official_pattern','reconstruction','external_archive') or question_count is null),
  check (source_type in ('official_demo','official_pattern','reconstruction','external_archive') or (paper_sha256 is not null and expected_count is not null and pages is not null))
);
alter table public.entry_past_papers enable row level security;
revoke all on public.entry_past_papers from public, anon, authenticated;
grant select, insert, update, delete on public.entry_past_papers to service_role;
-- No browser-access policies. Read-only authenticated server API checks eligibility.
insert into public.entry_past_papers(exam,body,year,version,source_group,question_count,expected_count,distinct_group_count,pages,paper_url,key_url,key_status,source_type,syllabus,verification_note,paper_sha256,key_sha256)
values
('mdcat', 'UHS', 2026, 'A', 'uhs-2026', 180, 180, 180, 18, 'https://www.uhs.edu.pk/images/A.pdf', 'https://www.uhs.edu.pk/images/mdcat2026akey-code-A.jpg', 'verified', 'official', 'current', 'Official UHS paper; all 180 questions match the other three versions and the corresponding official key was cross-checked.', '66cfd34ec2237fef1a9e2b2f62fe823aecec1711d2d090fae3b648eb62ef1fcd', 'fd296c97b677d72952645ecc55a388d027ce5ee0fa0a93a3a61797e9c479dbac'),
('mdcat', 'UHS', 2026, 'B', 'uhs-2026', 180, 180, 180, 18, 'https://www.uhs.edu.pk/images/B.pdf', 'https://www.uhs.edu.pk/images/mdcat2026akey-code-B.jpg', 'verified', 'official', 'current', 'Official UHS paper; all 180 questions match the other three versions and the corresponding official key was cross-checked.', '1937daf64afd26a212cfcf2dbea5d5b089e43f6fcd345b7b4d9678747c32011e', '27bd9132d9344c0988f2dbaee33d7ddde1db51c4045f819df90713621bfe54e2'),
('mdcat', 'UHS', 2026, 'C', 'uhs-2026', 180, 180, 180, 18, 'https://www.uhs.edu.pk/images/C.pdf', 'https://www.uhs.edu.pk/images/mdcat2026akey-code-C.jpg', 'verified', 'official', 'current', 'Official UHS paper; all 180 questions match the other three versions and the corresponding official key was cross-checked.', '915b5cb3e612754edf8cac2e968c8c14cf95d935f1e30c71399f858d80802558', 'dc3116dac7bf0bdb65624c3c838c1fbea01457440129555c2c08a5d7cbaa7ff2'),
('mdcat', 'UHS', 2026, 'D', 'uhs-2026', 180, 180, 180, 18, 'https://www.uhs.edu.pk/images/D.pdf', 'https://www.uhs.edu.pk/images/mdcat2026akey-code-D.jpg', 'verified', 'official', 'current', 'Official UHS paper; all 180 questions match the other three versions and the corresponding official key was cross-checked.', 'e60c96eb62aafae0d8326845140218e8512b353fa485a49496622de9ee0f6154', '5317c936a8928c02bf81f32ff25fb2e13b911012d6509d2aa370cefe696f16e6'),
('mdcat', 'UHS', 2025, 'D', 'uhs-2025', 180, 180, null, 22, 'https://www.taleem360.com/uhs-mdcat-2025-original-paper-with-answer-key-pdf', 'https://www.uhs.edu.pk/mdcat2025/ANSERKEY12025.pdf', 'verified', 'reviewed_scan', 'current', 'Third-party scan, printed Code D and all 180 numbering verified; no original cover and Q178 edge clipped, not full verbatim certification', '5b77c97fa210474df705015db59a5c4381dbc676b6a6ac32c850b6e05048140c', 'a03f292bf6b508670c48dc765f479191014cfa27609b0e95e3bb487fd892a80a'),
('mdcat', 'UHS', 2023, 'D', 'uhs-2023', null, 200, null, 25, 'https://www.taleem360.com/uhs-mdcat-2023-original-paper-with-answer-key-pdf-oum', null, 'unavailable', 'partial_scan', 'legacy', 'Incomplete candidate; source cover explicitly says the first 16 questions are missing. No verified answer key.', 'bb897979a12f9596ca4a22efc5ac3679f1e75fc99a86767e99787b710a12dd0b', null),
('mdcat', 'KMU', 2024, 'A', 'kmu-2024', 200, 200, null, 10, 'https://cas.kmu.edu.pk/kmumdcat/qpapers/MDCATVerA.pdf', null, 'unavailable', 'official', 'legacy', 'Official legacy paper; 200 numbered stems and four choices verified. Matching official 2024 answer key is currently unavailable.', '98a6a2d4c6dd0f3fac226822967bf1613e893098fabde15f9d07d79b16077a48', null),
('mdcat', 'KMU', 2024, 'B', 'kmu-2024', 200, 200, null, 10, 'https://cas.kmu.edu.pk/kmumdcat/qpapers/MDCATVerB.pdf', null, 'unavailable', 'official', 'legacy', 'Official legacy paper; 200 numbered stems and four choices verified. Matching official 2024 answer key is currently unavailable.', '990be900fed784c1365da5031ef79cc02b9f4a19c649f712c5c620246f654b27', null),
('mdcat', 'KMU', 2024, 'C', 'kmu-2024', 200, 200, null, 10, 'https://cas.kmu.edu.pk/kmumdcat/qpapers/MDCATVerC.pdf', null, 'unavailable', 'official', 'legacy', 'Official legacy paper; 200 numbered stems and four choices verified. Matching official 2024 answer key is currently unavailable.', 'fff20c78c0f72bc84ae02ee5e7505c6d89bc5bc87960c6150e6881e45299b782', null),
('mdcat', 'KMU', 2024, 'D', 'kmu-2024', 200, 200, null, 10, 'https://cas.kmu.edu.pk/kmumdcat/qpapers/MDCATVerD.pdf', null, 'unavailable', 'official', 'legacy', 'Official legacy paper; 200 numbered stems and four choices verified. Matching official 2024 answer key is currently unavailable.', '9e7896a7062c14670d57d111b14c8ce6e34da32110f9623abdff0689cb5d14e2', null),
('mdcat', 'SZABMU', 2024, 'BLUE', 'szabmu-2024', 200, 200, null, 44, 'https://admission.szabmu.edu.pk/mdcat24/MDCAT-2024-SZABMU-BLUE.pdf', null, 'unavailable', 'official', 'legacy', 'Official legacy paper; 200 numbered stems and four choices verified. Matching official 2024 answer key is currently unavailable.', '6ce1c97d95870422d5f79ac9c54a52cff4ac802911f490095b9a818d79931678', null),
('mdcat', 'SZABMU', 2024, 'GREEN', 'szabmu-2024', 200, 200, null, 43, 'https://admission.szabmu.edu.pk/mdcat24/MDCAT-2024-SZABMU-GREEN.pdf', null, 'unavailable', 'official', 'legacy', 'Official legacy paper; 200 numbered stems and four choices verified. Matching official 2024 answer key is currently unavailable.', '763f38c2be1bc84683a5f858ebd6d6524bf4c57a0068a04b4d9845f76d2b2ecc', null),
('mdcat', 'SZABMU', 2024, 'PINK', 'szabmu-2024', 200, 200, null, 43, 'https://admission.szabmu.edu.pk/mdcat24/MDCAT-2024-SZABMU-PINK.pdf', null, 'unavailable', 'official', 'legacy', 'Official legacy paper; 200 numbered stems and four choices verified. Matching official 2024 answer key is currently unavailable.', '4682062f35c854e95d37b6188b9f49d62bc6d845d816fbd9f30d2f5b9ad20d78', null),
('mdcat', 'SZABMU', 2024, 'WHITE', 'szabmu-2024', 200, 200, null, 43, 'https://admission.szabmu.edu.pk/mdcat24/MDCAT-2024-SZABMU-WHITE.pdf', null, 'unavailable', 'official', 'legacy', 'Official legacy paper; 200 numbered stems and four choices verified. Matching official 2024 answer key is currently unavailable.', '28d0c7a970aae8009b14606e3162f7b238616064f71c6ec673ea7877f13127c1', null),
('mdcat', 'SZABMU', 2024, 'YELLOW', 'szabmu-2024', 200, 200, null, 43, 'https://admission.szabmu.edu.pk/mdcat24/MDCAT-2024-SZABMU-YELLOW.pdf', null, 'unavailable', 'official', 'legacy', 'Official legacy paper; 200 numbered stems and four choices verified. Matching official 2024 answer key is currently unavailable.', '7d770a49472b36abf026c4e2b311954b6eb3e48e19ace86ea13472bfc421ddae', null),
('ecat', 'UET', 2026, 'Pattern', 'uet-2026-references', null, null, null, null, 'https://ecat.uet.edu.pk/general/ecat', null, 'unavailable', 'official_pattern', 'current', 'Official 2026 ECAT format and subject combinations; not a released past paper.', null, null),
('ecat', 'UET', 2026, 'Mock demo', 'uet-2026-references', null, null, null, null, 'https://www.youtube.com/watch?v=dA9OjXeAtkE', null, 'unavailable', 'official_demo', 'current', 'Official mock demonstration linked by UET admissions FAQ; not a released past paper.', null, null),
('ecat', 'UET', 2026, 'FAQ', 'uet-2026-references', null, null, null, null, 'https://admission.uet.edu.pk/faqs/', null, 'unavailable', 'official_pattern', 'current', 'Official admission FAQs, including the ECAT mock demonstration.', null, null),
('ecat', 'ParhaiKrlo', 2026, 'Reconstructed', 'parhaikrlo-ecat', null, null, null, null, 'https://www.parhaikrlo.com/past-papers/ecat', null, 'unavailable', 'reconstruction', 'unverified', 'Third-party reconstructions from recall; some questions are rewritten or replaced. No original UET paper or official key verified.', null, null),
('ecat', 'PLS Academy', 2026, 'Paper archive', 'pls-ecat', null, null, null, null, 'https://plsboost.com/ecat-past-papers/', null, 'unavailable', 'external_archive', 'unverified', 'Third-party index spanning several years. Authenticity, individual paper dates and keys are not independently verified.', null, null),
('ecat', 'Ilmkidunya', 2026, 'Paper archive', 'ilmkidunya-ecat', null, null, null, null, 'https://www.ilmkidunya.com/past_papers/ecat-past-papers.aspx', null, 'unavailable', 'external_archive', 'unverified', 'Third-party past, sample and model paper index; no official full question paper or answer key verified.', null, null)
on conflict(exam,body,year,version) do nothing;
notify pgrst,'reload schema';
commit;
