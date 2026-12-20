"""Optional localhost server. The static practice screens also work without Flask."""
import json
import os
from pathlib import Path
from urllib.request import Request, urlopen

from flask import Flask, abort, jsonify, request, send_from_directory

ROOT = Path(__file__).resolve().parent
app = Flask(__name__, static_folder=None)
PUBLIC_FILES = frozenset({
    "index.html", "bank.css", "practice.html", "practice.css",
    "practice.js", "practice-core.js", "questions.js",
})


def load_bank():
    """Read the JSON array without evaluating JavaScript or starting a subprocess."""
    source = (ROOT / "questions.js").read_text(encoding="utf-8")
    data = source.split("const QUESTIONS =", 1)[1].lstrip()
    questions, _ = json.JSONDecoder().raw_decode(data)
    categories = {
        "product": "Product Sense",
        "behavioral": "Behavioral / Leadership",
        "technical": "Technical / AI",
        "strategy": "Strategy / Metrics",
    }
    groups = {category: [] for category in categories.values()}
    for item in questions:
        groups[categories[item["cat"]]].append({
            field: item[field] for field in ("id", "question", "hint")
        })
    # The original Python endpoint also offered a fifth category.
    career = [
        ("Why do you want to work on this product?", "Link a user need to a skill you want to apply."),
        ("Which experience changed your approach to product decisions?", "Share an example you can discuss publicly."),
        ("Which skill do you want to improve next?", "Identify a specific practice opportunity."),
        ("What would you learn in your first month here?", "Describe the people you would listen to and why."),
    ]
    groups["Career Story"] = [
        {"id": f"cs{i}", "question": question, "hint": hint}
        for i, (question, hint) in enumerate(career, start=1)
    ]
    return groups


QUESTION_BANK = load_bank()


def call_claude(prompt: str, api_key: str) -> str:
    payload = {
        "model": os.environ.get("COACH_MODEL", "claude-opus-4-5"),
        "max_tokens": 1024,
        "system": "You are a product interview coach. Use only the details the candidate supplies. "
                  "Never infer a candidate's employer or invent results.",
        "messages": [{"role": "user", "content": prompt}],
    }
    req = Request(
        "https://api.anthropic.com/v1/messages",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "x-api-key": api_key,
            "anthropic-version": "2023-06-01",
        },
        method="POST",
    )
    with urlopen(req, timeout=30) as response:
        return json.load(response)["content"][0]["text"].strip()


@app.get("/")
def index():
    return send_from_directory(ROOT, "index.html")


@app.get("/<filename>")
def asset(filename):
    if filename not in PUBLIC_FILES:
        abort(404)
    return send_from_directory(ROOT, filename)


@app.get("/api/questions")
def get_questions():
    return jsonify(QUESTION_BANK)


def fields(*names):
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or any(not isinstance(data.get(k, ""), str) for k in names):
        abort(400, description="Expected a JSON object of text fields.")
    return [data.get(k, "").strip() for k in names]


def ask(prompt, api_key, field):
    if not api_key:
        return jsonify(error="API key required"), 400
    try:
        answer = call_claude(prompt, api_key)
        if field == "question":
            answer = answer.strip('"').strip()
        return jsonify({field: answer})
    except (OSError, ValueError, KeyError, IndexError, TypeError):
        return jsonify(error="The feedback service was unavailable. Check your settings."), 502


@app.post("/api/feedback")
def get_feedback():
    question, answer, category, key = fields("question", "answer", "category", "api_key")
    if not answer:
        return jsonify(error="Answer cannot be empty"), 400
    prompt = f"""Review this {category} interview response.
Question
{question}

Answer
{answer}

Give a score out of 10 with reasons, two strengths, two gaps and one concrete
revision. For behavioral answers, check situation, task, action and result.
Use only information actually in the answer."""
    return ask(prompt, key, "feedback")


@app.post("/api/generate_question")
def generate_question():
    company, role, category, key = fields("company", "role", "category", "api_key")
    prompt = f"""Write one {category or 'Product Sense'} interview question
for a {role or 'Senior Product Manager'} candidate at {company or 'a fictional tech company'}.
Give the candidate a realistic constraint and a decision to make.
Return only the question."""
    return ask(prompt, key, "question")


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5050, debug=False)
