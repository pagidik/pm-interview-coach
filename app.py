import os
import sys
import json
import subprocess
from flask import Flask, request, jsonify, send_from_directory

app = Flask(__name__, static_folder=".")

# ---------- Question Bank (Kishore-specific) ----------
QUESTION_BANK = {
    "Product Sense": [
        {
            "id": "ps1",
            "question": "You're the PM for SOLIDWORKS' generative AI features. A survey shows 70% of users ignore them. How do you diagnose and fix adoption?",
            "hint": "Think about user research, workflow integration, and change management in enterprise CAD"
        },
        {
            "id": "ps2",
            "question": "Design an AI feature for SOLIDWORKS that helps mechanical engineers who don't know how to prompt AI effectively. What would you build?",
            "hint": "This is the 'Vibe CADing' problem — think about meeting users where they are"
        },
        {
            "id": "ps3",
            "question": "You have $500K and 6 months. Build a product that bridges autonomous vehicle engineering and AI-assisted design. What do you build?",
            "hint": "Leverage your Mercedes-Benz AV background + SOLIDWORKS experience"
        },
        {
            "id": "ps4",
            "question": "How would you redesign the SOLIDWORKS onboarding experience for 2026, given that most new engineers are Gen Z and grew up with AI tools?",
            "hint": "Consider AI-native workflows vs. traditional CAD learning curves"
        },
        {
            "id": "ps5",
            "question": "Dassault Systèmes wants to enter the consumer 3D printing market. Should they? If yes, what's the MVP?",
            "hint": "Think enterprise vs consumer dynamics, brand positioning, make/buy/partner"
        }
    ],
    "Behavioral / Leadership": [
        {
            "id": "bl1",
            "question": "Tell me about a time you had to influence a major product decision without direct authority. Walk me through how you did it.",
            "hint": "Think about your roadmap work at SOLIDWORKS — getting buy-in from engineering, design, leadership"
        },
        {
            "id": "bl2",
            "question": "You spoke at 3DEXPERIENCE World to 5,000+ engineers. What was the most important thing you learned about communicating technical AI concepts to non-AI audiences?",
            "hint": "Draw on your public speaking experience — what actually landed vs what confused people"
        },
        {
            "id": "bl3",
            "question": "Give me an example of a product bet you made that didn't pan out. What happened and what did you change afterward?",
            "hint": "Be specific and show ownership — don't blame team/market. Show the lesson."
        },
        {
            "id": "bl4",
            "question": "How do you manage a roadmap when you have 10 good ideas and resources for 3?",
            "hint": "Talk about your prioritization framework — impact, effort, strategic alignment"
        },
        {
            "id": "bl5",
            "question": "Describe a time you had to kill a feature you personally loved. How did you make the call and communicate it?",
            "hint": "Show data-driven decision-making over personal attachment"
        }
    ],
    "Technical / AI": [
        {
            "id": "ta1",
            "question": "What's the difference between a RAG system and fine-tuning for an enterprise product like SOLIDWORKS? When would you choose each?",
            "hint": "This tests whether you can translate AI concepts into product tradeoffs (latency, cost, customization)"
        },
        {
            "id": "ta2",
            "question": "Your 'Generative Drawing Experience' shipped in Aug 2025. Walk me through a technical challenge you had to deeply understand as PM to unblock the team.",
            "hint": "Pick something real — ML model accuracy thresholds, CAD data formats, inference latency targets"
        },
        {
            "id": "ta3",
            "question": "How do you define and measure 'quality' for an AI feature that generates CAD geometry from natural language descriptions?",
            "hint": "Think about automated metrics vs. user satisfaction vs. engineering correctness"
        },
        {
            "id": "ta4",
            "question": "You have a computer vision model used in autonomous vehicle perception that's 94% accurate. Is that good enough to ship? Walk through your reasoning.",
            "hint": "Draw on your Mercedes-Benz AV work — what matters beyond accuracy (latency, failure modes, edge cases)"
        },
        {
            "id": "ta5",
            "question": "Explain how SLAM works to a non-technical stakeholder who needs to fund your robotics project.",
            "hint": "Simultaneous Localization and Mapping — your Northeastern/Mercedes background. Clarity over jargon."
        }
    ],
    "Strategy / Metrics": [
        {
            "id": "sm1",
            "question": "SOLIDWORKS has 3.7M users. Define the North Star metric for your AI features team and explain why you picked it.",
            "hint": "Should reflect long-term value creation, not just feature usage. Think retention, expansion, mission."
        },
        {
            "id": "sm2",
            "question": "Your AI feature shows strong engagement in the first week but steep drop-off by week 4. How do you investigate?",
            "hint": "Funnel analysis, cohort analysis, user interviews — structure your approach"
        },
        {
            "id": "sm3",
            "question": "How would you evaluate whether SOLIDWORKS should build AI models in-house vs. using OpenAI/Anthropic APIs?",
            "hint": "Think cost, data privacy (enterprise CAD = sensitive IP), customization, latency, vendor lock-in"
        },
        {
            "id": "sm4",
            "question": "You need to present the ROI of your AI roadmap to the CFO. What's your framework?",
            "hint": "Tie to revenue (expansion, retention), cost savings (support reduction), and strategic moats"
        }
    ],
    "Career Story": [
        {
            "id": "cs1",
            "question": "Walk me through your career: from autonomous vehicles at Mercedes to AI product management at SOLIDWORKS. What's the through-line?",
            "hint": "The through-line is AI applied to engineering workflows. Tell it as a deliberate narrative, not accidents."
        },
        {
            "id": "cs2",
            "question": "You have a CoRL 2023 paper with 22 citations. How does academic research make you a better PM?",
            "hint": "Rigorous thinking, hypothesis-driven approach, understanding ML researchers' perspective, credibility"
        },
        {
            "id": "cs3",
            "question": "Why would you leave a VP-track role at a Fortune 500 to join an early-stage startup?",
            "hint": "Be honest about the founder itch — connect it to your values and risk tolerance"
        },
        {
            "id": "cs4",
            "question": "What's 'Vibe CADing' and why does it matter for the future of manufacturing?",
            "hint": "Your coined term — own it with conviction. Natural language → physical objects is a major paradigm shift."
        }
    ]
}

KISHORE_CONTEXT = """
You are an expert PM interview coach helping Kishore Reddy Pagidi prepare for senior/staff AI PM roles.

Kishore's background:
- AI Product Manager at SOLIDWORKS (Dassault Systèmes) — owns AI roadmap for design solutions
- Coined 'Vibe CADing' — natural language to CAD geometry
- Shipped 'Generative Drawing Experience' (Aug 2025)
- Speaker at 3DEXPERIENCE World 2025 & 2026 — 5,000+ attendees
- Previously: Mercedes-Benz R&D North America (autonomous vehicles, computer vision, SLAM)
- Suzuki R&D
- MS Robotics, Northeastern University
- CoRL 2023 paper: 'One-shot Imitation Learning via Interaction Warping' — 22 citations, co-authors from Google DeepMind, Microsoft Research
- 4 UK patents

You evaluate PM interview answers. Give direct, honest feedback.
"""

def call_claude(prompt: str, api_key: str) -> str:
    """Call Claude API via subprocess to avoid import issues."""
    payload = {
        "model": "claude-opus-4-5",
        "max_tokens": 1024,
        "system": KISHORE_CONTEXT,
        "messages": [{"role": "user", "content": prompt}]
    }
    
    script = f"""
import urllib.request, json, sys

api_key = {json.dumps(api_key)}
payload = {json.dumps(payload)}

req = urllib.request.Request(
    'https://api.anthropic.com/v1/messages',
    data=json.dumps(payload).encode('utf-8'),
    headers={{
        'Content-Type': 'application/json',
        'x-api-key': api_key,
        'anthropic-version': '2023-06-01'
    }},
    method='POST'
)
try:
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.loads(resp.read().decode('utf-8'))
        print(data['content'][0]['text'])
except Exception as e:
    print(f'ERROR: {{e}}')
    sys.exit(1)
"""
    
    result = subprocess.run(
        [sys.executable, "-c", script],
        capture_output=True, text=True, timeout=45
    )
    
    if result.returncode != 0 or result.stdout.startswith('ERROR:'):
        raise Exception(result.stdout or result.stderr)
    
    return result.stdout.strip()


# ---------- Routes ----------

@app.route("/")
def index():
    return send_from_directory(".", "index.html")

@app.route("/api/questions")
def get_questions():
    return jsonify(QUESTION_BANK)

@app.route("/api/feedback", methods=["POST"])
def get_feedback():
    data = request.json
    question = data.get("question", "")
    answer = data.get("answer", "")
    category = data.get("category", "")
    api_key = data.get("api_key", "")
    
    if not answer.strip():
        return jsonify({"error": "Answer cannot be empty"}), 400
    if not api_key.strip():
        return jsonify({"error": "API key required"}), 400
    
    prompt = f"""PM Interview Question ({category}):
"{question}"

Candidate's Answer:
"{answer}"

Evaluate this answer. Be direct and specific. Structure your feedback as:

**Score: X/10**

**Strengths** (what worked):
- [2-3 specific strengths from their answer]

**Gaps** (what's missing or weak):
- [2-3 specific gaps or vague areas]

**STAR Check:**
- Situation: [present/missing/weak]
- Task: [present/missing/weak]  
- Action: [present/missing/weak]
- Result: [present/missing/weak — did they quantify impact?]

**Stronger Version** (the key thing to add or reframe):
[2-4 sentences showing what a stronger answer looks like, drawing on Kishore's actual background]

Keep feedback punchy. Interviewers remember first and last impressions."""

    try:
        feedback = call_claude(prompt, api_key)
        return jsonify({"feedback": feedback})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/api/generate_question", methods=["POST"])
def generate_question():
    data = request.json
    company = data.get("company", "a top tech company")
    role = data.get("role", "Senior AI Product Manager")
    category = data.get("category", "Product Sense")
    api_key = data.get("api_key", "")
    
    if not api_key.strip():
        return jsonify({"error": "API key required"}), 400
    
    prompt = f"""Generate ONE tough PM interview question for Kishore for a {role} role at {company}.

Category: {category}

The question should:
1. Be specific to {company}'s context if known (their products, challenges, market position)
2. Draw on Kishore's background where relevant (CAD/AI/robotics/AV experience)
3. Be the kind that separates strong candidates from great ones
4. Have a clear "right" framing (not just an opinion question)

Return ONLY the question text, nothing else. No preamble."""

    try:
        question = call_claude(prompt, api_key)
        return jsonify({"question": question.strip('"').strip()})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    print("AI PM Interview Prep starting on http://localhost:5050")
    app.run(port=5050, debug=False)
