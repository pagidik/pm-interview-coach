// The array is JSON so Flask can read the same bank without running JavaScript.
// These IDs also identify saved drafts. Keep them stable across releases.
const QUESTIONS = [
  {
    "id": "ps1",
    "cat": "product",
    "catLabel": "Product Sense",
    "title": "Week-one drop-off",
    "probe": "People who try the feature love it, but only 8% ever find it. What would you change first?",
    "criterion": "I separated finding the feature from getting value out of it.",
    "question": "Your company just shipped an AI feature that 70% of users ignore after the first week. Walk me through how you diagnose the problem and what you do next.",
    "hint": "Use research and funnel data to choose one explanation to test."
  },
  {
    "id": "ps2",
    "cat": "product",
    "catLabel": "Product Sense",
    "title": "An invisible assistant",
    "probe": "A new user accepts a bad suggestion. How would they notice the mistake and undo it?",
    "criterion": "I described a concrete way to recover from a bad suggestion.",
    "question": "Design an AI feature for a product used by people who aren't AI-savvy. How would you fit it into their existing routine?",
    "hint": "Think about meeting users where they are vs. teaching them a new paradigm."
  },
  {
    "id": "ps3",
    "cat": "product",
    "catLabel": "Product Sense",
    "title": "Six months to launch",
    "probe": "Your first three potential buyers like the demo but refuse to pay. What would you test next?",
    "criterion": "I identified the buyer and a way to test willingness to pay.",
    "question": "You have $500K and 6 months. Build an AI-powered B2B product for an industry you know well. What do you build and why?",
    "hint": "Be specific about the industry and pain point. Show you understand the buyer vs. user distinction."
  },
  {
    "id": "ps4",
    "cat": "product",
    "catLabel": "Product Sense",
    "title": "First-run experience",
    "probe": "What would a new user accomplish in the first sixty seconds with an empty account?",
    "criterion": "I gave the user a useful first outcome with no existing data.",
    "question": "Pick any enterprise SaaS product and redesign its onboarding for 2026, assuming most new users grew up with AI tools and have zero patience for manuals.",
    "hint": "Consider AI-native UX patterns vs. traditional onboarding flows."
  },
  {
    "id": "ps5",
    "cat": "product",
    "catLabel": "Product Sense",
    "title": "Build, buy or partner",
    "probe": "The vendor doubles its prices in year two. Which part of your decision changes?",
    "criterion": "I named a switching cost and a way to limit it.",
    "question": "A competitor just launched a feature that your users are asking for. Should you build it, buy it, or partner? Walk through your decision framework.",
    "hint": "Think about build vs buy vs partner, differentiation, resource cost, and timeline."
  },
  {
    "id": "ta1",
    "cat": "technical",
    "catLabel": "Technical / AI",
    "title": "Choosing an approach",
    "probe": "The source material changes every day. How would you check tomorrow’s answers for freshness?",
    "criterion": "I tied my choice to a changing source of information.",
    "question": "What's the difference between RAG, fine-tuning, and prompt engineering as AI product strategies? When would you choose each?",
    "hint": "Go beyond definitions — translate these into product tradeoffs in cost, latency, accuracy and maintenance."
  },
  {
    "id": "ta2",
    "cat": "technical",
    "catLabel": "Technical / AI",
    "title": "The last six percent",
    "probe": "Suppose almost every error affects first-time users. Would you still launch?",
    "criterion": "I considered who experiences the errors and what each error costs.",
    "question": "Your AI feature has 94% accuracy in testing. A stakeholder says 'let's ship it.' What questions do you ask before saying yes?",
    "hint": "Think about failure modes, edge cases, real-world distribution shift, and the cost of errors."
  },
  {
    "id": "ta3",
    "cat": "technical",
    "catLabel": "Technical / AI",
    "title": "Measuring quality",
    "probe": "The benchmark improves, but users undo more suggestions. Which signal do you trust and why?",
    "criterion": "I connected an evaluation metric to what a user actually does.",
    "question": "How do you define and measure 'quality' for a generative AI feature? Give a concrete example using a public or fictional product.",
    "hint": "Automated metrics vs. human eval vs. business metrics — where does each fall short?"
  },
  {
    "id": "ta4",
    "cat": "technical",
    "catLabel": "Technical / AI",
    "title": "Explain the model",
    "probe": "Your listener asks what the extra budget would buy. Give your answer in one sentence.",
    "criterion": "I explained a tradeoff in language the decision-maker could use.",
    "question": "Explain a key ML concept (your choice) to a non-technical stakeholder who controls your budget. What's your approach?",
    "hint": "Pick one you genuinely understand deeply. Show how you translate jargon into business value."
  },
  {
    "id": "ta5",
    "cat": "technical",
    "catLabel": "Technical / AI",
    "title": "Pressure to launch",
    "probe": "You have two weeks to collect evidence. What would make you stop the release?",
    "criterion": "I gave a measurable stopping condition and a safe fallback.",
    "question": "A PM-engineering disagreement: your team says an ML model needs 3 more months of training data. You're under pressure to ship. How do you resolve it?",
    "hint": "What data do you need to make the call? Who do you involve? What's the risk framework?"
  },
  {
    "id": "bl1",
    "cat": "behavioral",
    "catLabel": "Behavioral",
    "title": "Influence without authority",
    "probe": "What did the person who disagreed with you get right? How did that change your plan?",
    "criterion": "I explained how someone else’s input changed my decision.",
    "question": "Tell me about a time you influenced a major product decision without direct authority. How did you do it and what was the outcome?",
    "hint": "STAR format. Be specific about who you needed to influence and what levers you used."
  },
  {
    "id": "bl2",
    "cat": "behavioral",
    "catLabel": "Behavioral",
    "title": "A failed bet",
    "probe": "What was the earliest warning you could have acted on?",
    "criterion": "I identified a signal I would look for next time.",
    "question": "Give me an example of a product bet you made that didn't work out. What happened, and what did you change afterward?",
    "hint": "Explain your part in the decision and what you learned."
  },
  {
    "id": "bl3",
    "cat": "behavioral",
    "catLabel": "Behavioral",
    "title": "Retiring a feature",
    "probe": "What did you do for the small group who depended on it every day?",
    "criterion": "I described a migration path for affected users.",
    "question": "Describe a time you had to kill a feature you personally loved. How did you make the call and communicate it to the team?",
    "hint": "Show data-driven thinking over personal attachment. How did you protect team morale?"
  },
  {
    "id": "bl4",
    "cat": "behavioral",
    "catLabel": "Behavioral",
    "title": "Learning under pressure",
    "probe": "Which decision would you have made differently without that technical knowledge?",
    "criterion": "I connected one thing I learned to a decision I made.",
    "question": "Describe a technically complex project you can discuss publicly. What did you have to learn to be effective, and how did you learn it?",
    "hint": "Explain how you got up to speed fast. Be specific."
  },
  {
    "id": "bl5",
    "cat": "behavioral",
    "catLabel": "Behavioral",
    "title": "Disagreeing with a lead",
    "probe": "The decision still goes against you. What do you do the next morning?",
    "criterion": "I described how I followed through after disagreement.",
    "question": "Describe a time you had to manage up — when your manager or leadership was pushing a direction you thought was wrong. What did you do?",
    "hint": "Show that you can push back with data and respect. Did you change their mind or disagree-and-commit?"
  },
  {
    "id": "sm1",
    "cat": "strategy",
    "catLabel": "Strategy & Metrics",
    "title": "A north star",
    "probe": "How could a team improve this number while making the product worse?",
    "criterion": "I identified a way to game the metric and added a guardrail.",
    "question": "Define the North Star metric for an AI product you know. Why this metric, and what are its failure modes?",
    "hint": "A good NSM reflects long-term value. What gaming risks does it have? What does it miss?"
  },
  {
    "id": "sm2",
    "cat": "strategy",
    "catLabel": "Strategy & Metrics",
    "title": "Choosing a provider",
    "probe": "What changes if you have to switch providers in thirty days?",
    "criterion": "I addressed ongoing cost, reversibility or data portability.",
    "question": "How would you evaluate whether your team should build a new AI capability in-house vs. use a third-party API (e.g., OpenAI, Anthropic)?",
    "hint": "Data privacy, cost at scale, vendor lock-in, differentiation, time to market — how do you weigh these?"
  },
  {
    "id": "sm3",
    "cat": "strategy",
    "catLabel": "Strategy & Metrics",
    "title": "Making the case",
    "probe": "The CFO cuts the budget in half. Which investment survives, and what evidence supports it?",
    "criterion": "I linked one investment to an outcome and a credible baseline.",
    "question": "You need to present the ROI of your AI roadmap to the CFO next week. What's your framework and what data do you gather?",
    "hint": "Tie to revenue (expansion, retention, new users), cost savings, and competitive moat."
  },
  {
    "id": "sm4",
    "cat": "strategy",
    "catLabel": "Strategy & Metrics",
    "title": "Retention by cohort",
    "probe": "The drop only affects people who joined through a free promotion. How does that change your plan?",
    "criterion": "I separated acquisition mix from changing product value.",
    "question": "Your AI feature shows strong engagement in week 1 but drops 60% by week 4. Walk through your investigation plan.",
    "hint": "Cohort analysis, funnel drop-off, qualitative research — structure your approach."
  },
  {
    "id": "sm5",
    "cat": "strategy",
    "catLabel": "Strategy & Metrics",
    "title": "Ten ideas, three slots",
    "probe": "Your highest-ranked bet now needs twice as much engineering time. What drops off the list?",
    "criterion": "I described a real opportunity cost and a reason to revisit the plan.",
    "question": "How do you prioritize a roadmap when you have 10 strong ideas and resources for 3? Walk through your framework with a concrete example.",
    "hint": "Show a real framework (RICE, ICE, opportunity scoring). Then show how you handle stakeholder disagreement on priorities."
  }
];

if (typeof module !== 'undefined') module.exports = QUESTIONS;
