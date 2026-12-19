"use client";
// app/(dashboard)/knowledge/page.tsx
// Knowledge Base - Search and RAG testing

import { useState, useEffect } from "react";
import Header from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Search, RefreshCw, Bot, Sparkles, FileText, Sparkle
} from "lucide-react";
import { toast } from "sonner";

interface SearchResult {
  chunkId: string;
  score: number;
  content: string;
  pageNumber: number | null;
  document: { id: string; title: string; fileName: string } | null;
}

interface RAGResult {
  context: string;
  question: string;
  sources: Array<{ chunkId: string; score: number; pageNumber: number | null; documentId: string }>;
  confidence: number;
}

export default function KnowledgePage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);

  const [ragQuestion, setRagQuestion] = useState("");
  const [ragResult, setRagResult] = useState<RAGResult | null>(null);
  const [ragLoading, setRagLoading] = useState(false);

  const [topK, setTopK] = useState(5);
  const [threshold, setThreshold] = useState(0.5);

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearchLoading(true);
    try {
      const res = await fetch("/api/knowledge/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: searchQuery, topK, threshold }),
      });
      if (!res.ok) throw new Error("Search failed");
      const data = await res.json();
      setSearchResults(data.results || []);
    } catch (err: any) {
      toast.error(err.message || "Search failed");
    } finally {
      setSearchLoading(false);
    }
  };

  const handleRAG = async () => {
    if (!ragQuestion.trim()) return;
    setRagLoading(true);
    try {
      const res = await fetch("/api/knowledge/rag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: ragQuestion, topK, threshold, includeSources: true }),
      });
      if (!res.ok) throw new Error("RAG query failed");
      const data = await res.json();
      setRagResult(data);
    } catch (err: any) {
      toast.error(err.message || "RAG query failed");
    } finally {
      setRagLoading(false);
    }
  };

  return (
    <div className="flex flex-col">
      <Header title="Knowledge Base" description="Search documents and test RAG-powered question answering" />

      <div className="space-y-6 p-6">
        {/* Settings */}
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4" /> Search Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Top K Results</label>
              <select
                value={topK}
                onChange={(e) => setTopK(parseInt(e.target.value))}
                className="w-full px-3 py-2 rounded-md border border-border bg-background"
              >
                <option value={3}>3</option>
                <option value={5}>5</option>
                <option value={10}>10</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Similarity Threshold</label>
              <input
                type="range"
                min={0.1}
                max={0.9}
                step={0.1}
                value={threshold}
                onChange={(e) => setThreshold(parseFloat(e.target.value))}
                className="w-full"
              />
              <p className="text-xs text-muted-foreground">{threshold}</p>
            </div>
          </CardContent>
        </Card>

        {/* Vector Search */}
        <Card className="border-border/60">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Search className="h-4 w-4" /> Vector Search
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input
                placeholder="Search your knowledge base..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                className="flex-1"
              />
              <Button onClick={handleSearch} disabled={searchLoading || !searchQuery.trim()}>
                <Search className="h-4 w-4 mr-1" />
                {searchLoading ? "Searching..." : "Search"}
              </Button>
            </div>

            {searchResults.length > 0 ? (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Found {searchResults.length} result(s)
                </p>
                <div className="space-y-3">
                  {searchResults.map((result, i) => (
                    <Card key={result.chunkId} className="border-border/40 p-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <Badge variant="secondary">{Math.round(result.score * 100)}%</Badge>
                            {result.document && (
                              <span className="text-xs text-muted-foreground">{result.document.title}</span>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground line-clamp-3">{result.content}</p>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-muted-foreground text-center py-8">
                Enter a query and click Search to find relevant document chunks
              </p>
            )}
          </CardContent>
        </Card>

        {/* RAG Question Answering */}
        <Card className="border-border/60">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Bot className="h-4 w-4" /> RAG Question Answering
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <CardDescription>
              Test RAG-powered question answering. The system will retrieve relevant context from your documents and provide it for answer generation.
            </CardDescription>
            <div className="flex gap-2">
              <Input
                placeholder="Ask a question about your documents..."
                value={ragQuestion}
                onChange={(e) => setRagQuestion(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleRAG()}
                className="flex-1"
              />
              <Button onClick={handleRAG} disabled={ragLoading || !ragQuestion.trim()}>
                <Sparkle className="h-4 w-4 mr-1" />
                {ragLoading ? "Thinking..." : "Ask"}
              </Button>
            </div>

            {ragResult && (
              <div className="space-y-4">
                <div className="p-4 rounded-lg bg-muted/50 border border-border/40">
                  <p className="font-medium mb-2">Answer Context:</p>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">{ragResult.context}</p>
                  <p className="text-xs text-muted-foreground mt-2">
                    Confidence: {Math.round(ragResult.confidence * 100)}%
                  </p>
                </div>

                {ragResult.sources.length > 0 && (
                  <div>
                    <h4 className="font-medium mb-2">Sources:</h4>
                    <div className="space-y-2">
                      {ragResult.sources.map((source, i) => (
                        <Card key={source.chunkId} className="border-border/40 p-3">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-medium">Source {i + 1}</span>
                            <Badge variant="secondary">{Math.round(source.score * 100)}%</Badge>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">
                            Page: {source.pageNumber || "N/A"} · Document: {source.documentId}
                          </p>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Links */}
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-4 w-4" /> Document Management
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <a href="/documents">
              <Button variant="outline" className="w-full justify-between gap-2">
                <span>Manage Documents</span>
                <FileText className="h-4 w-4" />
              </Button>
            </a>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
