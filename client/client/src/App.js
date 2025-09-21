import React, { useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  RadialBarChart,
  RadialBar,
} from "recharts";

const BACKEND = process.env.REACT_APP_BACKEND_URL || "http://localhost:8080";

function extractJSONFromText(text) {
  if (!text || typeof text !== "string") return null;
  const fenceMatch = text.match(/```json\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    try {
      return JSON.parse(fenceMatch[1].trim());
    } catch (e) {}
  }
  const anyFence = text.match(/```[\s\S]*?```/);
  if (anyFence) {
    const inner = anyFence[0].replace(/```/g, "").trim();
    try {
      return JSON.parse(inner);
    } catch (e) {}
  }
  const braceMatch = text.match(/({[\s\S]*})/);
  if (braceMatch) {
    try {
      return JSON.parse(braceMatch[1]);
    } catch (e) {}
  }
  return null;
}

function normalizeAIResponse(rawAnalysis) {
  if (!rawAnalysis) return null;
  if (typeof rawAnalysis === "object" && (rawAnalysis.company || rawAnalysis.score || rawAnalysis.strengths)) {
    return rawAnalysis;
  }
  if (typeof rawAnalysis === "object" && rawAnalysis.raw && typeof rawAnalysis.raw === "string") {
    const parsed = extractJSONFromText(rawAnalysis.raw);
    return parsed || { raw: rawAnalysis.raw };
  }
  if (typeof rawAnalysis === "object" && rawAnalysis.response && rawAnalysis.response.candidates) {
    try {
      const cand = rawAnalysis.response.candidates[0];
      if (cand && cand.content && Array.isArray(cand.content.parts)) {
        const txt = cand.content.parts.map((p) => p.text || "").join("\n");
        const parsed = extractJSONFromText(txt);
        return parsed || { raw: txt };
      }
      return rawAnalysis;
    } catch (e) {
      return rawAnalysis;
    }
  }
  if (typeof rawAnalysis === "string") {
    const parsed = extractJSONFromText(rawAnalysis);
    return parsed || { raw: rawAnalysis };
  }
  return rawAnalysis;
}

function Badge({ level }) {
  if (level === "High") return <span className="px-2 py-1 rounded text-sm bg-red-100 text-red-700">High</span>;
  if (level === "Medium") return <span className="px-2 py-1 rounded text-sm bg-yellow-100 text-yellow-700">Medium</span>;
  return <span className="px-2 py-1 rounded text-sm bg-green-100 text-green-700">Low</span>;
}

function displayVal(v) {
  if (v === undefined || v === null) return "Not available";
  if (Array.isArray(v) && v.length === 0) return "Not available";
  if (typeof v === "string" && (v.trim() === "" || v === "Unknown")) return "Not available";
  return v;
}

export default function App() {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [rawResponse, setRawResponse] = useState(null);
  const [error, setError] = useState("");

  const handleFileSelect = (e) => {
    setAnalysis(null);
    setRawResponse(null);
    setError("");
    const list = Array.from(e.target.files || []);
    setFiles(list);
  };

  const handleAnalyze = async () => {
    if (!files || files.length === 0) {
      setError("Please select at least one file to analyze.");
      return;
    }
    setError("");
    setLoading(true);
    setAnalysis(null);
    setRawResponse(null);

    try {
      const fd = new FormData();
      files.forEach((f) => fd.append("files", f));

      const resp = await fetch(`${BACKEND}/api/analyze`, {
        method: "POST",
        body: fd,
      });

      if (!resp.ok) {
        const txt = await resp.text();
        throw new Error(`Server error ${resp.status}: ${txt}`);
      }

      const json = await resp.json();
      const aiPayload = json?.analysis ?? json;
      setRawResponse(aiPayload);

      const normalized = normalizeAIResponse(aiPayload);
      setAnalysis(normalized);
    } catch (err) {
      console.error("Analyze error:", err);
      setError(String(err.message || err));
    } finally {
      setLoading(false);
    }
  };

  const radialData = analysis && typeof analysis.score === "number" ? [{ name: "score", value: analysis.score }] : [{ name: "score", value: 0 }];

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="flex justify-between items-center px-6 py-4 bg-white shadow">
        <div>
          <h1 className="text-xl font-bold text-blue-700">AI Analyst</h1>
          <div className="text-sm text-gray-600">Startup Evaluation Platform</div>
        </div>
        <div className="text-sm text-gray-500">Local dev: {BACKEND}</div>
      </header>

      <main className="p-8 flex-1">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center bg-white shadow-sm">
            <p className="text-lg font-semibold mb-2">Upload Startup Materials</p>
            <p className="text-sm text-gray-500 mb-4">Drag & drop or click to select PDFs, CSVs, transcripts.</p>

            <input id="fileInput" type="file" multiple onChange={handleFileSelect} className="hidden" />
            <label htmlFor="fileInput" className="inline-block cursor-pointer bg-blue-600 text-white px-4 py-2 rounded-md">
              Select Files
            </label>

            <div className="mt-4 text-left">
              <div className="text-sm font-medium">Selected files:</div>
              <ul className="list-disc list-inside text-sm text-gray-700">
                {files.length === 0 ? <li className="text-gray-500">No files selected</li> : files.map((f, i) => <li key={i}>{f.name} • {(f.size / 1024).toFixed(0)} KB</li>)}
              </ul>
            </div>

            <div className="mt-4 flex items-center gap-3 justify-center">
              <button onClick={handleAnalyze} disabled={loading} className={`px-4 py-2 rounded-md font-semibold ${loading ? "bg-gray-400 text-gray-800" : "bg-indigo-600 text-white"}`}>
                {loading ? "Analyzing…" : "Analyze"}
              </button>

              <button onClick={() => { setFiles([]); setAnalysis(null); setRawResponse(null); setError(""); }} className="px-3 py-2 rounded-md border">
                Clear
              </button>
            </div>

            {error && <div className="mt-3 text-sm text-red-600">{error}</div>}
          </div>

          {loading && (
            <div className="text-center">
              <div className="inline-flex items-center gap-2 p-3 bg-yellow-50 rounded">
                <svg className="animate-spin h-5 w-5 text-yellow-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"></path>
                </svg>
                <span className="text-sm text-gray-700">Waiting for AI analysis…</span>
              </div>
            </div>
          )}

          {analysis ? (
            <div className="space-y-6">
              <div className="p-6 bg-white shadow rounded-xl">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-2xl font-bold">{displayVal(analysis.company) === "Not available" ? "Untitled" : analysis.company}</h2>
                    <div className="text-sm text-gray-500">{displayVal(analysis.sector)} • {displayVal(analysis.location)}</div>
                  </div>

                  <div className="w-40 text-center">
                    <div className="text-sm text-gray-600">AI Score</div>
                    <div style={{ width: 100, height: 100, margin: "0 auto" }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <RadialBarChart innerRadius="70%" outerRadius="100%" data={radialData} startAngle={90} endAngle={-270}>
                          <RadialBar minAngle={15} background clockWise dataKey="value" fill="#f59e0b" cornerRadius={10} />
                        </RadialBarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="text-sm mt-2 font-bold">{typeof analysis.score === "number" ? analysis.score : "Not available"}/100</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
                  <div><strong>Founded</strong><div className="text-sm text-gray-600">{displayVal(analysis.founded)}</div></div>
                  <div><strong>Stage</strong><div className="text-sm text-gray-600">{displayVal(analysis.stage)}</div></div>
                  <div><strong>Funding</strong><div className="text-sm text-gray-600">{displayVal(analysis.funding)}</div></div>
                  <div><strong>Revenue</strong><div className="text-sm text-gray-600">{displayVal(analysis.revenue)}</div></div>
                </div>
              </div>

              {analysis.scoreBreakdown && (
                <div className="p-6 bg-white shadow rounded-xl">
                  <h3 className="text-lg font-semibold mb-3">Score Breakdown</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {analysis.scoreBreakdown.map((s, i) => (
                      <div key={i} className="p-3 bg-gray-50 rounded">
                        <div className="text-sm text-gray-600">{s.metric}</div>
                        <div className="text-2xl font-bold text-blue-600">{s.score}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {analysis.benchmarkData && (
                <div className="p-6 bg-white shadow rounded-xl">
                  <h3 className="text-lg font-semibold mb-3">Sector Benchmarking</h3>
                  <div style={{ width: "100%", height: 220 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analysis.benchmarkData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="metric" />
                        <YAxis />
                        <Tooltip />
                        <Bar dataKey="startup" fill="#3b82f6" name="Startup" />
                        <Bar dataKey="median" fill="#9ca3af" name="Sector Median" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {analysis.risks && (
                <div className="p-6 bg-white shadow rounded-xl">
                  <h3 className="text-lg font-semibold mb-3">Risk Assessment</h3>
                  <div className="grid md:grid-cols-3 gap-4">
                    {analysis.risks.map((r, i) => (
                      <div key={i} className="p-4 border rounded bg-gray-50">
                        <div className="flex items-center justify-between">
                          <div className="font-semibold">{r.title || r.name || "Unnamed risk"}</div>
                          <Badge level={r.level || r.severity || "Low"} />
                        </div>
                        <div className="text-sm text-gray-600 mt-2">{r.explanation || r.description || ""}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="p-6 bg-white shadow rounded-xl">
                <h3 className="text-lg font-semibold mb-3">Investment Recommendation</h3>
                <div className="grid md:grid-cols-3 gap-4">
                  <div>
                    <div className="font-semibold">Strengths</div>
                    <ul className="list-disc list-inside text-sm mt-2">
                      {(Array.isArray(analysis.strengths) ? analysis.strengths : ["Not available"]).map((s, i) => <li key={i}>{displayVal(s)}</li>)}
                    </ul>
                  </div>
                  <div>
                    <div className="font-semibold">Concerns</div>
                    <ul className="list-disc list-inside text-sm mt-2">
                      {(Array.isArray(analysis.concerns) ? analysis.concerns : ["Not available"]).map((c, i) => <li key={i}>{displayVal(c)}</li>)}
                    </ul>
                  </div>
                  <div>
                    <div className="font-semibold">Next Steps</div>
                    <ul className="list-disc list-inside text-sm mt-2">
                      {(Array.isArray(analysis.nextSteps) ? analysis.nextSteps : ["Not available"]).map((n, i) => <li key={i}>{displayVal(n)}</li>)}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-6 bg-white rounded-xl shadow text-sm text-gray-600">
              No analysis yet. Upload files and click Analyze.
            </div>
          )}

          {rawResponse && (
            <div className="p-4 bg-black text-white rounded">
              <div className="text-xs text-gray-200 mb-2">Raw AI response (debug)</div>
              <pre className="text-xs whitespace-pre-wrap">{JSON.stringify(rawResponse, null, 2)}</pre>
            </div>
          )}
        </div>
      </main>

      <footer className="bg-white py-4 text-center text-gray-500 border-t">
        Powered by Google AI technologies • Gemini Pro analysis engine
      </footer>
    </div>
  );
}
