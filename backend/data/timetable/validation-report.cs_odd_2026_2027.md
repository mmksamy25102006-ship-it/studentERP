# Timetable Validation Report - CS Odd Sem 2026-2027

- Source: CS_TIMETABLE_ODD SEM 2026-2027 Final.pdf
- Day orders: 6
- Classes: 10
- Periods/day: 5
- Total slots: 300 (expected 300)

## Structural checks
- Total slot count == 300: PASS
- Every class/day has periods 1-5: PASS
- Span bounds valid: PASS

## Lab/Project spans (must be visually verified against PDF)
- D1 I BSC A P3-P5 C++ LAB LAB=LAB 1 faculty=P3:SJS | P4:SJS | P5:SJS
- D1 II BSC A P1-P2 DS LAB LAB=LAB 1 faculty=P1:KI | P2:KI
- D1 III BSC B P1-P2 IP LAB LAB=LAB 2 faculty=P1:SI | P2:SI
- D1 I MSC P4-P5 DAA LAB LAB=LAB 3 faculty=P4:SP | P5:SP
- D1 II MSC P1-P2 NLP LAB LAB=LAB 3 faculty=P1:RS | P2:RS
- D1 II MCA P3-P5 MINI PROJECT LAB=LAB 2 faculty=P3:GS/GR | P4:GS/GR | P5:GS/GR
- D2 I BSC B P3-P5 C++ LAB LAB=LAB 1 faculty=P3:SN | P4:SN | P5:SN
- D2 II BSC A P1-P3 PHP LAB LAB=LAB 1 faculty=P1:SJS/PSJ | P2:SJS/PSJ | P3:SJS/PSJ
- D2 III BSC A P1-P2 IP LAB LAB=LAB 2 faculty=P1:HB | P2:HB
- D2 I MSC P4-P5 PYTHON LAB LAB=LAB 3 faculty=P4:GR | P5:GR
- D2 II MSC P1-P3 WEB APP LAB LAB=LAB 3 faculty=P1:SN/GS | P2:SN/GS | P3:GS/SJA
- D2 II MCA P4-P5 .NET LAB LAB=LAB 2 faculty=P4:SJ | P5:SJ
- D3 I BSC B P1-P2 OA LAB LAB=LAB 1 faculty=P1:SJA | P2:SJA
- D3 II BSC B P3-P5 DS LAB LAB=LAB 3 faculty=P3:RSL | P4:RSL | P5:RSL
- D3 III BSC A P4-P5 MINI PROJECT LAB=LAB 2 faculty=P4:RSJ/PSJ | P5:RSJ/PSJ
- D3 III BSC B P4-P5 MINI PROJECT LAB=LAB 1 faculty=P4:SJ/SI/RS | P5:SJ/SI/RS
- D3 III BCA P1-P2 ASP.NET LAB LAB=LAB 2 faculty=P1:PSJ | P2:PSJ
- D3 I MSC P1-P2 PYTHON LAB LAB=LAB 3 faculty=P1:GR | P2:GR
- D4 I BSC A P1-P2 OA LAB LAB=LAB 1 faculty=P1:PSJ/SP | P2:PSJ/SP
- D4 I BSC B P4-P5 C++ LAB LAB=LAB 1 faculty=P4:SN | P5:SN
- D4 II BSC B P1-P2 PHP LAB LAB=LAB 3 faculty=P1:KI | P2:KI
- D4 III BSC B P4-P5 IP LAB LAB=LAB 2 faculty=P4:SI | P5:SI
- D4 II MSC P4-P5 NLP LAB LAB=LAB 3 faculty=P4:RS | P5:RS
- D4 II MCA P1-P3 MINI PROJECT LAB=LAB 2 faculty=P1:GS/SJS | P2:GR/GS/SJS | P3:GS/SJS/GR
- D5 I BSC A P1-P2 C++ LAB LAB=LAB 1 faculty=P1:SJS | P2:SJS
- D5 II BSC A P3-P5 DS LAB LAB=LAB 1 faculty=P3:KI | P4:KI | P5:KI
- D5 II BSC B P1-P2 DS LAB LAB=LAB 3 faculty=P1:RSL | P2:RSL
- D5 III BSC A P4-P5 MINI PROJECT LAB=LAB 2 faculty=P4:PSJ/RSJ | P5:RSJ
- D5 II MSC P3-P4 WEB APP LAB LAB=LAB 3 faculty=P3:SJA/GS | P4:SJA/GS
- D5 II MCA P1-P2 .NET LAB LAB=LAB 2 faculty=P1:SJ | P2:SJ
- D6 III BSC A P4-P5 IP LAB LAB=LAB 2 faculty=P4:HB | P5:HB
- D6 III BSC B P4-P5 MINI PROJECT LAB=LAB 1 faculty=P4:SI/RS/SJ | P5:SI/RS
- D6 III BCA P1-P2 ASP.NET LAB LAB=LAB 2 faculty=P1:PSJ | P2:PSJ
- D6 I MSC P4-P5 DAA LAB LAB=LAB 3 faculty=P4:SP | P5:SP

## Per-page text verification (all 6 PDF pages)

- Page 1 (Day Order 1): PASS | 10 class rows: 10/10 | slots: 50
- Page 2 (Day Order 2): PASS | 10 class rows: 10/10 | slots: 50
- Page 3 (Day Order 3): PASS | 10 class rows: 10/10 | slots: 50
- Page 4 (Day Order 4): PASS | 10 class rows: 10/10 | slots: 50
- Page 5 (Day Order 5): PASS | 10 class rows: 10/10 | slots: 50
- Page 6 (Day Order 6): PASS | 10 class rows: 10/10 | slots: 50

- Overall text-level cross-check across all 6 pages: PASS

## Ambiguities requiring visual confirmation against original PDF
- Day 2 II BSC A: extracted text merges TAMIL/DS/ENGLISH around P4-P5; dataset set to P4=TAMIL, P5=DS (KI) based on nearby token '(KI)'. Confirm P5 subject against PDF image.
- Day 2 II MSC: WEB APP LAB (LAB 3) spans P1-P3; faculty initials vary by period in text (SN,GS / SN,GS / GS,SJA). Dataset preserves per-period initials as shown; confirm exact per-period mapping.
- Day 4 II MCA: MINI PROJECT (LAB 2) spans P1-P3 with multiple faculty groups (GS,SJS / GR,GS,SJS / GS,SJS,GR). Confirm per-period grouping.
- Day 5 III BSC A: MINI PROJECT (LAB 2) spans P4-P5 with initials (PSJ,RSJ) then (RSJ). Confirm split.
- Day 5 II MSC: P5 appears empty after P3-P4 WEB APP LAB in extracted text; dataset marks P5 as FREE. Confirm against PDF image.
- Day 6 III BSC B: MINI PROJECT (LAB 1) spans P4-P5 with (SI,RS,SJ)/(SI,RS). Confirm split.
- Tamil/English periods have no faculty initials in PDF; initials left empty (not guessed).

## Notes
- No weekday-to-day-order mapping is stored.
- Break (10:12-10:27 after Period 2) is config-only, not a timetable entry.
- Faculty identity mapping is admin-managed; initials are stored as-is.