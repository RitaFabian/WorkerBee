import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from dotenv import load_dotenv
import google.generativeai as genai
import json

# Load environment variables from .env file
load_dotenv()

# Initialize FastAPI
app = FastAPI(title="WorkerBee AI Triage & Dispatch Engine")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure Gemini — key loaded from environment, never hardcoded
gemini_api_key = os.getenv("GEMINI_API_KEY")
if not gemini_api_key:
    raise RuntimeError("GEMINI_API_KEY is not set. Copy .env.example to .env and add your key.")

genai.configure(api_key=gemini_api_key)

# --- MOCK DATABASE ---
# Expanded to 20 artisans with Nigerian names across various trades and zones
ARTISANS_DB = [
    # Electrical
    {"id": "A101", "name": "Chinedu O.",   "skill": "Electrical",  "rating": 4.9, "zone": "Jabi",      "status": "available"},
    {"id": "A102", "name": "Emeka U.",     "skill": "Electrical",  "rating": 4.5, "zone": "Wuse",      "status": "available"},
    {"id": "A103", "name": "Aisha B.",     "skill": "Electrical",  "rating": 4.8, "zone": "Maitama",   "status": "available"},
    {"id": "A104", "name": "Femi K.",      "skill": "Electrical",  "rating": 4.6, "zone": "Kubwa",     "status": "busy"},
    {"id": "A105", "name": "Nnamdi E.",    "skill": "Electrical",  "rating": 4.7, "zone": "Lugbe",     "status": "available"},

    # Plumbing
    {"id": "A106", "name": "Tunde A.",     "skill": "Plumbing",    "rating": 4.8, "zone": "Gwarinpa",  "status": "available"},
    {"id": "A107", "name": "Ngozi M.",     "skill": "Plumbing",    "rating": 4.9, "zone": "Asokoro",   "status": "available"},
    {"id": "A108", "name": "Abubakar S.", "skill": "Plumbing",    "rating": 4.4, "zone": "Garki",     "status": "available"},
    {"id": "A109", "name": "Kelechi I.",   "skill": "Plumbing",    "rating": 4.7, "zone": "Wuse",      "status": "busy"},
    {"id": "A110", "name": "Blessing O.", "skill": "Plumbing",    "rating": 4.5, "zone": "Karu",      "status": "available"},

    # Mechanical
    {"id": "A111", "name": "Marcus V.",    "skill": "Mechanical",  "rating": 4.7, "zone": "Jabi",      "status": "available"},
    {"id": "A112", "name": "Olamide D.",   "skill": "Mechanical",  "rating": 4.9, "zone": "Maitama",   "status": "available"},
    {"id": "A113", "name": "Ibrahim H.",   "skill": "Mechanical",  "rating": 4.6, "zone": "Lugbe",     "status": "available"},
    {"id": "A114", "name": "Chika N.",     "skill": "Mechanical",  "rating": 4.8, "zone": "Gwarinpa",  "status": "busy"},
    {"id": "A115", "name": "Yusuf A.",     "skill": "Mechanical",  "rating": 4.5, "zone": "Kubwa",     "status": "available"},

    # Carpentry
    {"id": "A116", "name": "Folake T.",    "skill": "Carpentry",   "rating": 4.8, "zone": "Asokoro",   "status": "available"},
    {"id": "A117", "name": "Uche C.",      "skill": "Carpentry",   "rating": 4.6, "zone": "Garki",     "status": "available"},
    {"id": "A118", "name": "Zainab R.",    "skill": "Carpentry",   "rating": 4.9, "zone": "Jabi",      "status": "available"},
    {"id": "A119", "name": "Dayo W.",      "skill": "Carpentry",   "rating": 4.7, "zone": "Wuse",      "status": "busy"},
    {"id": "A120", "name": "Segun P.",     "skill": "Carpentry",   "rating": 4.5, "zone": "Karu",      "status": "available"},
]

# --- PYDANTIC MODELS ---
class TriageResponse(BaseModel):
    category: str = Field(description="Strictly one of: Plumbing, Electrical, Mechanical, Carpentry, or General")
    urgency:  str = Field(description="Strictly 'high' or 'low'")
    summary:  str = Field(description="A 1-sentence summary of the problem")

class UserRequest(BaseModel):
    user_id:   str
    user_zone: str
    message:   str

# --- MATCHING ALGORITHM ---
def find_best_artisan(required_skill: str, user_zone: str):
    # 1. Filter for matching skill AND available status
    eligible = [
        a for a in ARTISANS_DB
        if a["skill"] == required_skill and a["status"] == "available"
    ]

    if not eligible:
        return None

    # 2. Score: +5 points for same zone, plus star rating
    for artisan in eligible:
        location_score = 5.0 if artisan["zone"].lower() == user_zone.lower() else 0.0
        artisan["match_score"] = location_score + artisan["rating"]

    # 3. Sort by highest score first
    eligible.sort(key=lambda x: x["match_score"], reverse=True)

    # 4. Return best match, removing the temporary score key
    best = eligible[0].copy()
    del best["match_score"]
    return best

# --- MAIN API ENDPOINT ---
@app.post("/api/v1/book-service")
async def process_triage_and_dispatch(request: UserRequest):
    try:
        # Step 1: AI Triage
        model = genai.GenerativeModel('gemini-2.5-flash')
        system_instructions = """
        You are the primary AI Triage Agent for WorkerBee in Nigeria.
        Analyze the user's complaint, summarize it, and assign a category and urgency.
        High urgency: water leaks, power outages, security risks.
        Low urgency: routine maintenance.

        Local context examples:
        - "My gen won't start"                          -> Mechanical or Electrical
        - "Nepa took light and changeover is sparking"  -> Electrical, high
        - "Pumping machine is just humming"             -> Plumbing
        - "My door hinges are falling off"              -> Carpentry
        """

        prompt = f"{system_instructions}\n\nUser Issue: {request.message}"
        response = model.generate_content(
            prompt,
            generation_config=genai.GenerationConfig(
                response_mime_type="application/json",
                response_schema=TriageResponse,
                temperature=0.1,
            )
        )
        triage_data = json.loads(response.text)

        # Step 2: Dispatch Matching Engine
        matched_artisan = find_best_artisan(triage_data["category"], request.user_zone)

        if not matched_artisan:
            raise HTTPException(
                status_code=404,
                detail=f"No available artisans found for {triage_data['category']} in your area."
            )

        # Step 3: Return the complete package to the frontend
        return {
            "status":           "success",
            "dispatch_status":  "Artisan Assigned",
            "user_id":          request.user_id,
            "ticket":           triage_data,
            "assigned_artisan": matched_artisan,
        }

    except HTTPException as he:
        raise he
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
