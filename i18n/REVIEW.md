# Kannada review notes

All Kannada strings live in `i18n/kn.json`. They were written for this prototype and
**must be reviewed by a native Kannada speaker before any real deployment**, ideally
someone familiar with student welfare language in Karnataka.

Strings flagged for human review (terminology or tone):

| Key | Current wording | Why it needs review |
| --- | --- | --- |
| `landing.privacyPoints` | ಗೋಪ್ಯತೆ / ಅನಾಮಧೇಯ phrasing | Privacy wording must match the ethics-approved consent text exactly. |
| `landing.consentCheckbox` | consent sentence | Legal consent wording needs review (DPDP Act, institutional policy). |
| `survey.section.individual` | "ಒತ್ತಡ ನಿಭಾಯಿಸುವುದು ಮತ್ತು ದಿನನಿತ್ಯದ ಜೀವನ" | Check the most natural student phrasing for "coping". |
| `survey.q.*` (all items) | item statements | Reading level and stigma-free tone need a student-facing review. |
| `survey.options.frequency` | ಎಂದೂ ಇಲ್ಲ / ಅಪರೂಪಕ್ಕೆ / ಕೆಲವೊಮ್ಮೆ … | Confirm frequency labels are understood consistently. |
| `survey.options.friends` | "ಸುಮಾರು ಅರ್ಧ" | Confirm "about half" reads naturally. |
| `survey.q.use_inhalants_30d` | "ಉಸಿರಾಡುವ ಪದಾರ್ಥಗಳು (ಉದಾ. ಬಣ್ಣ, ಅಂಟು)" | Inhalant examples must be locally appropriate and not instructional. |
| `help.helplineBody` | "ಉಚಿತ ಸಹಾಯವಾಣಿ" | Verify the toll-free claim and service description before publishing. |
| `help.directoryNote` | placeholder directory warning | Must match the final verified-directory policy. |
| `thanks.*` | support and disclaimer text | Must match the help page and disclaimer approved by the ethics review. |

## Scope language

The Kannada dictionary deliberately says ಮಾದಕ ದ್ರವ್ಯ (substance) rather than any
enforcement or clinical term. Keep it supportive and stigma-free. Do not add items
outside the approved scope (alcohol, cannabis, inhalants, other substances).

## Layout checks

Kannada text is longer than English on some mobile widths. Check the survey at 360 px
width after any copy change; option buttons wrap rather than truncate.
