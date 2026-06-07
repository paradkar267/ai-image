"use client";

import { useState, useEffect } from "react";
import { Sparkles, Image as ImageIcon, Loader2, Download, ExternalLink } from "lucide-react";

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [aspectRatio, setAspectRatio] = useState("1:1");
  const [style, setStyle] = useState("photorealistic");
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [taskId, setTaskId] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  // Polling logic
  useEffect(() => {
    let intervalId: NodeJS.Timeout;

    if (taskId && isGenerating) {
      intervalId = setInterval(async () => {
        try {
          const res = await fetch(`http://localhost:8000/api/v1/tasks/${taskId}`);
          const data = await res.json();
          
          if (data.status === "completed") {
            setImageUrl(data.image_url);
            setIsGenerating(false);
            setStatusMessage("Generation complete!");
            clearInterval(intervalId);
          } else if (data.status === "failed") {
            setIsGenerating(false);
            setStatusMessage("Failed: " + data.error);
            clearInterval(intervalId);
          } else {
            setStatusMessage(`Processing image...`);
          }
        } catch (error) {
          console.error("Polling error", error);
        }
      }, 2000); // Poll every 2 seconds
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [taskId, isGenerating]);

  const handleGenerate = async () => {
    if (!prompt) return;
    setIsGenerating(true);
    setStatusMessage("Submitting request to inference queue...");
    setTaskId(null);
    setImageUrl(null);

    try {
      const response = await fetch("http://localhost:8000/api/v1/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt,
          aspect_ratio: aspectRatio,
          style,
          num_images: 1,
        }),
      });

      const data = await response.json();
      
      if (response.ok) {
        setTaskId(data.task_id);
      } else {
        setStatusMessage("Error: " + (data.detail || "Failed to queue"));
        setIsGenerating(false);
      }
    } catch (error) {
      setStatusMessage("Failed to connect to the backend API.");
      setIsGenerating(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 text-white font-sans selection:bg-indigo-500/30">
      {/* Decorative Background Elements */}
      <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 mix-blend-overlay pointer-events-none"></div>
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-indigo-500/30 rounded-full blur-[128px] pointer-events-none"></div>
      <div className="absolute top-40 -right-40 w-96 h-96 bg-purple-500/30 rounded-full blur-[128px] pointer-events-none"></div>

      <div className="max-w-7xl mx-auto px-6 py-12 relative z-10">
        <header className="mb-16">
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400">
            AdGen AI
          </h1>
          <p className="mt-4 text-slate-400 text-lg max-w-2xl">
            Create stunning, high-converting ad creatives in seconds using state-of-the-art open-source diffusion models.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Controls Panel */}
          <div className="lg:col-span-5 space-y-8 bg-slate-900/50 backdrop-blur-xl border border-slate-800/50 rounded-3xl p-8 shadow-2xl">
            
            <div className="space-y-3">
              <label className="text-sm font-medium text-slate-300">Your Prompt</label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="A cinematic shot of a modern running shoe on a neon-lit street, photorealistic..."
                className="w-full h-32 bg-slate-950/50 border border-slate-800 rounded-xl p-4 text-slate-200 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 resize-none transition-all"
              />
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-3">
                <label className="text-sm font-medium text-slate-300">Aspect Ratio</label>
                <select 
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value)}
                  className="w-full bg-slate-950/50 border border-slate-800 rounded-xl p-3.5 text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 appearance-none"
                >
                  <option value="1:1">1:1 (Square)</option>
                  <option value="16:9">16:9 (Landscape)</option>
                  <option value="9:16">9:16 (Portrait)</option>
                  <option value="4:5">4:5 (Social)</option>
                </select>
              </div>

              <div className="space-y-3">
                <label className="text-sm font-medium text-slate-300">Style</label>
                <select 
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                  className="w-full bg-slate-950/50 border border-slate-800 rounded-xl p-3.5 text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 appearance-none"
                >
                  <option value="photorealistic">Photorealistic</option>
                  <option value="illustrative">Illustrative</option>
                  <option value="3d-render">3D Render</option>
                  <option value="minimalist">Minimalist</option>
                </select>
              </div>
            </div>

            <button 
              onClick={handleGenerate}
              disabled={isGenerating || !prompt}
              className="w-full relative group overflow-hidden rounded-xl p-[1px] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              <span className="absolute inset-0 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-xl opacity-80 group-hover:opacity-100 transition-opacity"></span>
              <div className="relative bg-slate-950 hover:bg-slate-900/80 transition-colors rounded-xl px-8 py-4 flex items-center justify-center gap-3">
                {isGenerating ? (
                  <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />
                ) : (
                  <Sparkles className="w-5 h-5 text-indigo-400" />
                )}
                <span className="font-semibold text-white">
                  {isGenerating ? "Generating..." : "Generate Ad Creative"}
                </span>
              </div>
            </button>
            
            {statusMessage && (
              <div className="p-4 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-sm flex justify-between items-center">
                <span>{statusMessage}</span>
                {taskId && <span className="opacity-50 font-mono text-xs">{taskId.substring(0, 8)}...</span>}
              </div>
            )}
          </div>

          {/* Preview Panel */}
          <div className="lg:col-span-7 flex flex-col items-center justify-center min-h-[500px] bg-slate-900/30 backdrop-blur-md border border-slate-800/50 rounded-3xl p-8 border-dashed border-slate-700/50 relative overflow-hidden group">
            
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 to-purple-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none"></div>

            {imageUrl ? (
              <div className="relative w-full h-full flex flex-col items-center z-10 animate-in fade-in zoom-in duration-500">
                <img 
                  src={imageUrl} 
                  alt="Generated Ad" 
                  className="rounded-2xl shadow-2xl max-h-[600px] object-contain border border-slate-700/50"
                />
                <div className="mt-6 flex gap-4">
                  <a href={imageUrl} download="ad-creative.png" className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition-colors text-sm font-medium">
                    <Download className="w-4 h-4" /> Download
                  </a>
                  <a href={imageUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition-colors text-sm font-medium">
                    <ExternalLink className="w-4 h-4" /> Open Full
                  </a>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center text-center space-y-4 relative z-10">
                <div className="w-20 h-20 rounded-2xl bg-slate-800/50 flex items-center justify-center shadow-inner mb-4 transition-all duration-500">
                  {isGenerating ? (
                    <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
                  ) : (
                    <ImageIcon className="w-8 h-8 text-slate-500" />
                  )}
                </div>
                <h3 className="text-xl font-medium text-slate-300">
                  {isGenerating ? "Crafting your creative..." : "Ready to Generate"}
                </h3>
                <p className="text-slate-500 max-w-sm">
                  {isGenerating 
                    ? "Our models are processing your prompt and rendering high-resolution pixels."
                    : "Your generated high-resolution ad creative will appear here."}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
