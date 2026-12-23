# From Generative Agents to Willowbrook

Source: Park et al., [Generative Agents: Interactive Simulacra of Human Behavior](https://arxiv.org/pdf/2304.03442v2), arXiv 2304.03442v2, 6 August 2023. The public version matches the supplied identifier. This project adapts the architecture to a personal office.

## Memory and retrieval · §4.1
Each agent owns a chronological stream. Entries carry creation and last-access hours, type, importance, text and supporting IDs. Incoming meeting excerpts are capped at 240 characters. Full current messages remain in the journal. Recall adds three independently min–max normalized components with equal weights. Recency is 0.995 raised to elapsed simulated hours since access. Relevance uses cosine similarity of binary word vectors. This inexpensive approximation misses synonyms captured by the paper’s embeddings. Importance uses explicit event weights. Ranked results update access time and inform later reports.

## Reflection · §4.2
After accumulated importance reaches 35, the next checkpoint adds a finding with links to three records. Prior findings can be retrieved again. The paper used 150 and model-generated questions and insights. Here a smaller daily event stream and rule-based conclusions keep offline behavior reproducible. A reflection may repeat or overemphasize earlier evidence. Check its local IDs in the journal.

## Planning, reacting and space · §§4.3–5
A brief becomes four two-hour task blocks with a location and role-specific action. At each tick, agents read the prior snapshot of their peers at the new site. They prefer an informed contact, otherwise a less familiar one. This prevents information from crossing several contacts in a single tick. The latest active notice changes tasks and adds a verification warning. One alert per person is active at a time. New notices can replace old ones. Encounters and user inputs are logged. The map groups agents at sites. The playback animation is separate from the simulated clock.

## Evaluation and limits · §§6–8
The paper probes memory, planning, reaction and reflection through interviews and examines diffusion, relationships and coordination. This starter offers ranked memory inspection and counts contacts. Automated tests verify routing, diffusion, plan changes, evidence links and day continuity. The sample spread follows a programmed schedule. It does not establish human believability or reproduce the 25-person study, open-ended model-driven conversations, recursive fine-grained scheduling or physical object simulation. The 17-person all-to-all meeting is retained for organizational accountability.
