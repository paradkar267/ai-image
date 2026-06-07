import torch
from diffusers import DiffusionPipeline

# Load the recommended FLUX.1 schnell model
model_id = "black-forest-labs/FLUX.1-schnell"

def load_pipeline():
    print(f"Loading {model_id}...")
    import os
    token = os.getenv("HF_TOKEN")
    pipe = DiffusionPipeline.from_pretrained(
        model_id,
        torch_dtype=torch.bfloat16,
        token=token
        # revision="exact-commit-hash-here" # uncomment for production reproducibility
    )
    pipe.to("cuda")
    return pipe

def generate_ad(pipe, prompt: str, width: int = 1024, height: int = 1024, output_path: str = "output_ad.png"):
    print(f"Generating image for prompt: '{prompt}'...")
    image = pipe(
        prompt,
        height=height,
        width=width,
        num_inference_steps=25,
        guidance_scale=7.5
    ).images[0]
    
    image.save(output_path)
    print(f"Saved to {output_path}")
    return output_path

if __name__ == "__main__":
    pipe = load_pipeline()
    prompt = """Create a premium, high-converting marketing poster for a modern AI-powered business platform. Feature a futuristic yet professional design with sleek gradients, glowing AI elements, clean typography, and a luxury SaaS aesthetic. Showcase AI automation, content generation, ad creation, analytics, and business growth. Include a powerful headline: "Scale Your Business with AI-Powered Marketing" and a compelling subheadline: "Generate Ads, Social Posts, Images, Videos & Leads in Minutes." Add modern dashboard UI mockups, floating AI icons, data visualizations, and dynamic digital effects. Use a clean layout with strong visual hierarchy, premium lighting, depth, shadows, and a conversion-focused call-to-action button: Start Growing Today Ultra-realistic, high-resolution, professional branding, award-winning marketing design, 4K quality, suitable for social media ads, website hero banners, and promotional campaigns"""
    generate_ad(pipe, prompt, width=1024, height=1024)
