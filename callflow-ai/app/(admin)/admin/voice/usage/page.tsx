"use client";

import { Card, CardContent } from "@/components/ui/card";

export default function UsagePage() {
  return (
    <div className="space-y-6">
      <Card>
        <CardContent>
          <h1 className="text-2xl font-bold">Usage Analytics</h1>
          <p className="text-muted-foreground">Monitor provider usage</p>
        </CardContent>
      </Card>
    </div>
  );
}