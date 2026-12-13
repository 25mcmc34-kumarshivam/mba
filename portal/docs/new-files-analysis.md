# Analysis of the "new files" folder

Folder: `new files/` (46 PDFs). All of them have a text layer, so no OCR is needed. The PDFs stay untracked and are not committed.

## What is in the folder

| Group | Files | Questions | Answers in the file? |
|---|---|---|---|
| CMAT papers (Cracku), 2018-2026 | 14 | 100 each; 125 for 2021 Slot 1 and Slot 2 (1,450 total) | Partly. Compact answer markers (for example `95.C`) are present, but coverage varies (some papers show about 40-70 entries). Needs checking before import. |
| CET Logical Reasoning (CrossQ), 2024, 2025, 2026 | 15 | 75 each (1,125 total) | Yes. Each question has `Q.N Answer: Option X` with an explanation. |
| CET Quantitative Aptitude (CrossQ), 2024, 2025, 2026 | 15 | 50 each (750 total) | Yes, same format as Logical Reasoning. |
| MAH-CET 2023 question paper | 1 | 139 numbered questions | Not in this file. |
| MAH-CET 2023 answer key | 1 | 153 entries with explanations (more than the paper's 139) | Yes, but the counts do not match and need a check. |

## Findings to check before import

1. **Probable duplicates.** These pairs share the same question text:
   - `MBA CET 2026 Slot 1 Quantitative Aptitude` matches `MBA CET 2024 Slot 1 Quantitative Aptitude` (34 of 34 extracted questions).
   - `MBA CET 2026 Slot 1 Logical Reasoning` matches `MBA CET 2024 Slot 1 Logical Reasoning` (39 of 39 extracted questions).
   Import only one copy of each. The 2026 Slot 1 copies are excluded until you confirm they are reprints.
2. **MAH-CET 2023 counts differ.** The paper has 139 numbered questions but the key has 153 entries. The extra entries may be explanation headers, so the key needs checking before use.
3. **CMAT answers are incomplete in the text.** Some papers show answer markers for only about 40-70 of their questions. The answers must be confirmed before any CMAT question is imported.
4. **Topic analysis is not ready.** A keyword-based topic count was tried, but most questions fell into "Other", and the keyword "age" matched words such as "percentage" and "page". So no topic percentages are reported here. A proper topic pass is needed, using the question text and explanations.

## What can be built next (in order)

1. Import the CET Logical Reasoning and Quant sets (2024, 2025, and 2026 Slots 2-6, skipping the duplicate Slot 1 files). Their answers and explanations are already in the text.
2. Import the CMAT sets once the answer coverage is checked. CMAT needs five subject folders: Quant and DI, VARC, Logical Reasoning, Innovation and Entrepreneurship, and Static GK with Current Affairs.
3. Import MAH-CET 2023 after the key count is resolved.
