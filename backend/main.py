from fastapi import FastAPI, BackgroundTasks, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
import uvicorn
import asyncio
import uuid
import os
import httpx
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

app = FastAPI(title="AI Ad Image Generator API")

# Mount static files to serve the generated images
os.makedirs("static", exist_ok=True)
app.mount("/static", StaticFiles(directory="static"), name="static")

# Allow CORS — defaults to all origins; set FRONTEND_URL env var to restrict to your Vercel domain
FRONTEND_URL = os.getenv("FRONTEND_URL", "*")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

class GenerationRequest(BaseModel):
    prompt: str
    aspect_ratio: str = "1:1"
    style: str = "photorealistic"
    num_images: int = 1

# In-memory store for tasks
TASKS = {}
HF_TOKEN = os.getenv("HF_TOKEN")
if not HF_TOKEN:
    print("WARNING: HF_TOKEN is not set in the .env file!")
API_URL = "https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell"
FALLBACK_API_URL = "https://router.huggingface.co/hf-inference/models/stabilityai/stable-diffusion-xl-base-1.0"

async def generate_image_from_hf(prompt: str, aspect_ratio: str, style: str) -> bytes:
    # 1. Advanced Camera & Lighting Magic
    style_modifiers = {
        "photorealistic": "hyper-realistic, highly detailed, 8k resolution, shot on 35mm lens, f/1.8 aperture, studio lighting, global illumination, raw photo",
        "cinematic": "cinematic lighting, dramatic shadows, movie still, color graded, IMAX, anamorphic lens flare",
        "anime": "masterpiece anime style, studio ghibli, makoto shinkai, vibrant colors, stunning 2d illustration, highly detailed background",
        "3d_render": "octane render, unreal engine 5, ray tracing, beautiful 3d rendering, highly detailed textures",
        "minimalist": "minimalist design, clean lines, flat colors, modern vector art, award-winning composition, lots of negative space"
    }
    
    enhanced_prompt = prompt
    if style in style_modifiers:
        enhanced_prompt = f"{prompt}, {style_modifiers[style]}"
        
    # 2. Universal Negative Prompt to prevent ugly artifacts
    negative_prompt = "blurry, low quality, deformed, mutated, text, watermark, bad anatomy, bad lighting, worst quality, jpeg artifacts, overexposed, underexposed, amateur"
    
    # 3. Determine optimal dimensions
    dimensions = {
        "1:1": {"width": 1024, "height": 1024},
        "16:9": {"width": 1024, "height": 576},
        "9:16": {"width": 576, "height": 1024},
        "4:3": {"width": 1024, "height": 768},
        "3:4": {"width": 768, "height": 1024}
    }
    
    size = dimensions.get(aspect_ratio, {"width": 1024, "height": 1024})
    
    headers = {"Authorization": f"Bearer {HF_TOKEN}"}
    payload = {
        "inputs": enhanced_prompt,
        "parameters": {
            "width": size["width"],
            "height": size["height"],
            "negative_prompt": negative_prompt,
            "guidance_scale": 7.5,
            "num_inference_steps": 25 # Forces the AI to spend more time refining details
        }
    }
    
    async with httpx.AsyncClient(timeout=120.0) as client:
        print("Sending request to Hugging Face Cloud API...")
        # Try FLUX first
        response = await client.post(API_URL, headers=headers, json=payload)
        
        # If the free tier is rate limited or loading, try SDXL fallback
        if response.status_code != 200:
            print(f"FLUX model API returned {response.status_code}, trying SDXL fallback...")
            response = await client.post(FALLBACK_API_URL, headers=headers, json=payload)
            
        if response.status_code != 200:
            raise Exception(f"Failed to generate image from Cloud API: {response.text}")
            
        return response.content

async def process_image_generation(task_id: str, prompt: str, aspect_ratio: str, style: str):
    try:
        print(f"Task {task_id}: Starting cloud generation for prompt '{prompt[:30]}...'")
        image_bytes = await generate_image_from_hf(prompt, aspect_ratio, style)
        
        output_filename = f"{task_id}.png" 
        output_path = os.path.join("static", output_filename)
        
        with open(output_path, "wb") as f:
            f.write(image_bytes)
            
        TASKS[task_id]["status"] = "completed"
        base_url = os.getenv("RAILWAY_PUBLIC_DOMAIN", "http://localhost:8080")
        if not base_url.startswith("http"):
            base_url = f"https://{base_url}"
        TASKS[task_id]["image_url"] = f"{base_url}/static/{output_filename}"
        print(f"Task {task_id}: Completed successfully!")
        
    except Exception as e:
        print(f"Task {task_id}: Failed! Error: {str(e)}")
        TASKS[task_id]["status"] = "failed"
        TASKS[task_id]["error"] = str(e)


@app.get("/")
async def root():
    return {"status": "ok", "message": "AI Image Generator API"}


@app.post("/api/v1/generate")
async def generate_image(request: GenerationRequest, background_tasks: BackgroundTasks):
    task_id = str(uuid.uuid4())
    
    TASKS[task_id] = {
        "status": "processing",
        "prompt": request.prompt,
        "image_url": None,
        "error": None
    }
    
    background_tasks.add_task(process_image_generation, task_id, request.prompt, request.aspect_ratio, request.style)
    
    return {
        "status": "queued",
        "task_id": task_id,
        "message": "Image generation queued successfully."
    }

@app.get("/api/v1/tasks/{task_id}")
async def get_task_status(task_id: str):
    if task_id not in TASKS:
        raise HTTPException(status_code=404, detail="Task not found")
    return TASKS[task_id]

@app.get("/health")
async def health_check():
    return {"status": "ok"}

if __name__ == "__main__":
    port = int(os.getenv("PORT", 8080))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=True)
