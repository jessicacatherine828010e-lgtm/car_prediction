"""Flask API for the Car Price Prediction project.

Run from the project root:   python backend/app.py
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(Path(__file__).resolve().parent))

from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS

from ml.config import VIS_DIR
from predictor import ValidationError, get_predictor

DIST = ROOT / "frontend" / "dist"


def create_app():
    app = Flask(__name__, static_folder=None)
    CORS(app, resources={r"/api/*": {"origins": "*"}})
    pred = get_predictor()

    @app.get("/api/health")
    def health():
        return jsonify(status="ok", model=pred.bundle["model_name"], reference_year=pred.reference_year)

    @app.get("/api/summary")
    def summary():
        return jsonify(pred.summary())

    @app.get("/api/options")
    def options():
        return jsonify(pred.options())

    @app.get("/api/eda")
    def eda():
        return jsonify(pred.eda)

    @app.get("/api/metrics")
    def metrics():
        return jsonify(pred.metrics)

    @app.post("/api/predict")
    def predict():
        payload = request.get_json(silent=True)
        if payload is None:
            return jsonify(error="Request body must be valid JSON.", fields={}), 400
        try:
            return jsonify(pred.predict(payload))
        except ValidationError as exc:
            return jsonify(error="Please fix the highlighted fields.", fields=exc.errors), 422

    @app.get("/api/visualizations/<path:name>")
    def visualization(name):
        return send_from_directory(VIS_DIR, name)

    @app.errorhandler(404)
    def not_found(_):
        if request.path.startswith("/api/"):
            return jsonify(error="Endpoint not found."), 404
        # Serve the built React app (single-page routing) when it exists
        if DIST.exists():
            target = DIST / request.path.lstrip("/")
            if request.path != "/" and target.is_file():
                return send_from_directory(DIST, request.path.lstrip("/"))
            return send_from_directory(DIST, "index.html")
        return jsonify(error="Frontend not built. Run the React dev server (see README)."), 404

    @app.errorhandler(405)
    def bad_method(_):
        return jsonify(error="Method not allowed."), 405

    @app.errorhandler(Exception)
    def server_error(exc):
        from werkzeug.exceptions import HTTPException
        if isinstance(exc, HTTPException):
            return jsonify(error=exc.description), exc.code
        app.logger.exception(exc)
        return jsonify(error="Something went wrong on the server. Please try again."), 500

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
