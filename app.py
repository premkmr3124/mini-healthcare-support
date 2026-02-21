import os
from datetime import datetime
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from pymongo import MongoClient, DESCENDING
from dotenv import load_dotenv
from bson import ObjectId
import json

load_dotenv()

app = Flask(__name__, static_folder=".", static_url_path="")
CORS(app)

# ── MongoDB Connection ────────────────────────────────────────
MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/careconnect")

try:
    client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=5000)
    client.server_info()  # Force connection on startup
    db = client.get_default_database()
    reports_col = db["reports"]
    print("[OK] MongoDB connected successfully")
except Exception as e:
    print(f"[ERROR] MongoDB connection failed: {e}")
    exit(1)


# ── Helper ─────────────────────────────────────────────────────
def serialize(doc):
    """Convert MongoDB document to JSON-safe dict."""
    doc["_id"] = str(doc["_id"])
    return doc


# ── API Routes ─────────────────────────────────────────────────

@app.route("/api/reports", methods=["POST"])
def save_report():
    """Save a new patient report."""
    data = request.get_json()
    if not data or not data.get("text") or not data.get("time"):
        return jsonify({"error": "text and time are required"}), 400

    doc = {
        "text": data["text"],
        "time": data["time"],
        "createdAt": datetime.utcnow()
    }
    result = reports_col.insert_one(doc)
    doc["_id"] = str(result.inserted_id)
    return jsonify(doc), 201


@app.route("/api/reports", methods=["GET"])
def get_reports():
    """Return the 5 most recent reports."""
    docs = list(
        reports_col.find().sort("createdAt", DESCENDING).limit(5)
    )
    return jsonify([serialize(d) for d in docs])


@app.route("/api/reports", methods=["DELETE"])
def clear_reports():
    """Delete all reports."""
    reports_col.delete_many({})
    return jsonify({"message": "All reports cleared"})


# ── Serve Static Frontend ──────────────────────────────────────

@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_static(path):
    """Serve the frontend (index.html, style.css, script.js)."""
    if path and os.path.exists(os.path.join(app.static_folder, path)):
        return send_from_directory(app.static_folder, path)
    return send_from_directory(app.static_folder, "index.html")


# ── Start Server ───────────────────────────────────────────────
if __name__ == "__main__":
    port = int(os.getenv("PORT", 3000))
    print(f"[OK] Server running at http://localhost:{port}")
    app.run(host="0.0.0.0", port=port, debug=True)
