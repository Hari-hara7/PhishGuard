# Dataset notes

All three tasks use 0 for phishing and 1 for legitimate. The original CSV files remain available. Training normalizes inputs, collapses exact duplicates and removes any single normalized input with conflicting labels. Counts below describe the combined corpus before splitting.

| Task | Original rows | Distinct normalized originals | Additional rows | Combined distinct inputs | Training | Held out |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| URL host | 10,217 | 74 | 219,036 | 219,105 | 179,436 | 39,669 |
| Email | 10,020 | 40 | 1,600 | 1,640 | 1,351 | 289 |
| Document | 2,121 | 744 | 1,600 | 2,344 | 1,769 | 575 |

## URL data and attribution

The derived file `phiusiil_domains.csv.gz` adapts Arvind Prasad and Shalini Chandra's [PhiUSIIL Phishing URL (Website)](https://archive.ics.uci.edu/dataset/967/phiusiil+phishing+url+dataset), UCI Machine Learning Repository, 2024, [DOI](https://doi.org/10.1016/j.cose.2023.103545), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Preserve this attribution and the changes described here when redistributing this data.

To rebuild this file from the original UCI ZIP, run `python train/import_domains.py path/to/archive.zip` from `mlmodel`. The importer takes only the hostname and label, strips leading www and trailing dots, restricts characters and length, removes duplicates and excludes 58 conflicting hosts. Dots are stored as [.] to keep the entries inert. The training loader decodes these separators without connecting to any destination. The final merge also deduplicates hosts from the original collection and excludes one additional conflict.

The original URL collection contains only 221 distinct URL strings. Scheme, www and path patterns in the external data correlate strongly with the source class. The classifier therefore uses normalized hosts, character patterns and structural features. The scanner checks paths and transport separately.

## Text supplements

`synthetic_email.csv` and `synthetic_doc.csv` are deterministic fictional English examples. Each file contains routine and risky examples for 40 scenarios across 20 variations of context. The variants share core wording. They are not 1,600 independent incidents. Sender names and reference numbers are synthetic. The generator is in `train/expand_text.py`. The model uses normalized text. Sender and link comparisons happen separately.

## Evaluation

A seeded group split reserves about one fifth of groups for evaluation. Host grouping uses a suffix heuristic for common country-code domains and can misgroup some domains. Original text groups use character overlap with representative messages. All synthetic variants of a scenario stay together. Large training groups receive less weight per example. Vocabulary learning uses the training subset alone.

See [model reports](http://localhost:3000/models/) or `app/models/*_metadata.json` for the confusion counts. Precision, recall and F1 measure the binary models on held-out groups. The same URL split informed feature selection. These are development results. They do not measure contextual rules, current threats, unseen languages or live performance. Evaluate on an independent, recent sample before making deployment decisions.
