# Relay · project brief

Small support teams lose time manually routing incoming requests. Build an offline browser inbox that uses a trained text classifier to suggest a team, shows its evidence, sends ambiguous requests to review, and lets a person override and export decisions. Demonstrate with fictional tickets. No external services or actual customer data.

The President sets the problem and success criteria. The CEO owns delivery. Engineering, product design and quality leads coordinate implementation and associate tasks. Quality must test unseen tickets, browser interactions and safe rendering. Release engineering checks Git history and CI. A working demo and measured limitations are required before release.

## Delivery review

The coordinator combined President, CEO, integration, release and historian responsibilities. Three specialist agents worked on the classifier, frontend and test automation. The classifier and UI share a prediction contract. A separate batch coordinator passes validated tickets to classification and review. Human confirmation stays mandatory in the inbox because a small synthetic training set cannot establish real-world accuracy.

The first browser test was blocked by managed browser restrictions on local files. The test now serves only the four static assets over loopback. Desktop and mobile flows passed with no external requests. Six Node tests passed, including 16 of 16 fictional holdout phrases and checks of ambiguous tickets. Future evaluation needs a larger independently labeled dataset before real deployment.
