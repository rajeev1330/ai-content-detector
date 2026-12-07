# Detection model

- **Features (32):** sentence-length variation and spread, average sentence length, AI-typical phrase density, transition-word openers, contractions, informal words, hedges, pronoun use, punctuation rates (comma, semicolon, colon, parentheses, quotes, ellipses, dashes, ! and ?), digits, ALL-CAPS words, word length, long-word share, function-word density, moving-average type/token ratio, repeated bigrams, repeated sentence openers, markdown structure and paragraph-length variation. Defined in `extension/features.js`.
- **Model:** logistic regression with class balancing and L2 regularization. Signs are constrained to match linguistics (for example, slang can only push toward human), so the model can't learn dataset quirks. Weights live in `extension/detector.js`.
- **Training data:** 2,155 texts from the public [MAGE](https://huggingface.co/datasets/yaful/MAGE) test split. We used the five domains that contain both human and machine text (CMV, ELI5, TLDR, WritingPrompts, XSum) so topic can't leak into the label. Machine text comes from GPT-3.5, GPT-4, text-davinci-002/003, GLM-130B, LLaMA 7B to 65B, OPT, GPT-J and GPT-NeoX.
- **Modern-chatbot prior:** MAGE predates today's assistant voice, so a small hand-set term adds stock phrases, transitions and markdown, and subtracts slang. It is part of the evaluation below.

## Results (5-fold cross-validation, held-out folds)

| | ROC AUC | Human texts flagged at 80% | AI texts caught at 80% |
|---|---|---|---|
| v1 hand-tuned rules | 0.61 | n/a | n/a |
| **v2 trained (shipped)** | **0.76** | **1.8%** | **24%** |
| v2 with fairness mode | 0.76 | 0.6% | 11% |

At the 50% threshold v2 is 68% accurate. MAGE is deliberately hard: much of the machine text continues a human-written opening.
