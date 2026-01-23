import { useState } from 'react'
import { ChevronDown, ChevronRight, Check, Loader2, Clock, AlertCircle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { cn } from '@/lib/utils'

interface StepCardProps {
  step: {
    id: string
    name: string
    status: 'pending' | 'running' | 'completed' | 'error'
    data?: Record<string, unknown>
    reasoning?: string
    duration_ms?: number
  }
  isActive: boolean
}

export function StepCard({ step, isActive }: StepCardProps) {
  const [isOpen, setIsOpen] = useState(false)

  const statusIcon = {
    pending: <Clock className="h-4 w-4 text-muted-foreground" />,
    running: <Loader2 className="h-4 w-4 text-primary animate-spin" />,
    completed: <Check className="h-4 w-4 text-green-500" />,
    error: <AlertCircle className="h-4 w-4 text-destructive" />,
  }

  const statusBadge = {
    pending: <Badge variant="outline">Pending</Badge>,
    running: <Badge variant="default">Running</Badge>,
    completed: <Badge variant="secondary">Completed</Badge>,
    error: <Badge variant="destructive">Error</Badge>,
  }

  return (
    <Card className={cn(
      "transition-all duration-300",
      isActive && "ring-2 ring-primary",
      step.status === 'running' && "animate-step-pulse"
    )}>
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {statusIcon[step.status]}
              <CardTitle className="text-base">{step.name}</CardTitle>
            </div>
            <div className="flex items-center gap-2">
              {step.duration_ms !== undefined && (
                <span className="text-xs text-muted-foreground">
                  {step.duration_ms}ms
                </span>
              )}
              {statusBadge[step.status]}
              {step.data && (
                <CollapsibleTrigger asChild>
                  <button className="p-1 hover:bg-accent rounded">
                    {isOpen ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </button>
                </CollapsibleTrigger>
              )}
            </div>
          </div>
        </CardHeader>

        <CollapsibleContent>
          <CardContent>
            {step.data && (
              <div className="space-y-4">
                {/* Step-specific content rendering */}
                <StepDataRenderer stepId={step.id} data={step.data} />
                
                {/* Reasoning section */}
                {step.reasoning && (
                  <div className="mt-4 border-t border-border pt-4">
                    <h4 className="text-xs font-mono uppercase text-muted-foreground mb-2">
                      LLM Reasoning
                    </h4>
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                      {step.reasoning}
                    </p>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  )
}

interface StepDataRendererProps {
  stepId: string
  data: Record<string, unknown>
}

function StepDataRenderer({ stepId, data }: StepDataRendererProps) {
  switch (stepId) {
    case 'raw-errors':
      return <RawErrorsData data={data} />
    case 'clustering':
      return <ClusteringData data={data} />
    case 'context-search':
      return <ContextSearchData data={data} />
    case 'analysis':
      return <AnalysisData data={data} />
    case 'alert-preview':
      return <AlertPreviewData data={data} />
    default:
      return <pre className="code-block text-xs">{JSON.stringify(data, null, 2)}</pre>
  }
}

function RawErrorsData({ data }: { data: Record<string, unknown> }) {
  const errors = (data.errors || []) as Array<{
    id: string
    level: string
    message: string
    module: string
    function: string
    org_name: string
  }>
  
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 text-sm">
        <span><strong>{data.error_count as number}</strong> errors detected</span>
        <span><strong>{(data.orgs_affected as string[])?.length || 0}</strong> organizations affected</span>
      </div>
      
      <div className="space-y-2 max-h-64 overflow-y-auto">
        {errors.slice(0, 5).map((error, idx) => (
          <div key={error.id || idx} className="p-3 bg-muted/50 rounded-lg text-sm">
            <div className="flex items-center gap-2 mb-1">
              <Badge variant={error.level === 'ERROR' ? 'destructive' : 'secondary'}>
                {error.level}
              </Badge>
              <span className="text-muted-foreground font-mono text-xs">
                {error.module}.{error.function}
              </span>
            </div>
            <p className="text-muted-foreground truncate">{error.message}</p>
            <span className="text-xs text-muted-foreground">Org: {error.org_name}</span>
          </div>
        ))}
        {errors.length > 5 && (
          <p className="text-sm text-muted-foreground text-center">
            + {errors.length - 5} more errors
          </p>
        )}
      </div>
    </div>
  )
}

function ClusteringData({ data }: { data: Record<string, unknown> }) {
  const clusters = (data.clusters || []) as Array<{
    signature: string
    error_count: number
    affected_orgs: string[]
  }>
  
  return (
    <div className="space-y-3">
      <div className="text-sm">
        <span className="text-muted-foreground">{data.reduction as string}</span>
      </div>
      
      <div className="space-y-2">
        {clusters.map((cluster, idx) => (
          <div key={idx} className="p-3 bg-muted/50 rounded-lg">
            <p className="text-sm font-medium mb-2">{cluster.signature}</p>
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <span>{cluster.error_count} errors</span>
              <span>{cluster.affected_orgs.length} orgs</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function ContextSearchData({ data }: { data: Record<string, unknown> }) {
  const results = (data.results || []) as Array<{
    cluster_signature: string
    context: {
      code_snippets?: Array<{ title: string; content: string; source: string }>
      related_tickets?: Array<{ title: string; content: string }>
      is_mock?: boolean
    }
  }>
  
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span>Sources: {(data.sources_searched as string[])?.join(', ')}</span>
        {results[0]?.context?.is_mock && (
          <Badge variant="outline" className="text-xs">Mock Data</Badge>
        )}
      </div>
      
      {results.map((result, idx) => (
        <div key={idx} className="border border-border rounded-lg p-4 space-y-3">
          <h4 className="text-sm font-medium">{result.cluster_signature}</h4>
          
          {result.context.code_snippets?.map((snippet, sIdx) => (
            <div key={sIdx}>
              <div className="flex items-center gap-2 mb-1">
                <Badge variant="outline" className="text-xs">{snippet.source}</Badge>
                <span className="text-xs font-mono text-muted-foreground">{snippet.title}</span>
              </div>
              <pre className="code-block text-xs overflow-x-auto">
                {snippet.content.slice(0, 300)}
                {snippet.content.length > 300 && '...'}
              </pre>
            </div>
          ))}
          
          {result.context.related_tickets?.map((ticket, tIdx) => (
            <div key={tIdx} className="p-2 bg-muted/30 rounded">
              <Badge variant="outline" className="text-xs mb-1">Linear</Badge>
              <p className="text-sm font-medium">{ticket.title}</p>
              <p className="text-xs text-muted-foreground">{ticket.content}</p>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

function AnalysisData({ data }: { data: Record<string, unknown> }) {
  const analyses = (data.analyses || []) as Array<{
    signature: string
    severity: string
    root_cause: string
    impact: string
    suggested_action: string
    affected_orgs: string[]
  }>
  
  return (
    <div className="space-y-4">
      {analyses.map((analysis, idx) => (
        <div key={idx} className="border border-border rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-medium flex-1 mr-4">{analysis.signature}</h4>
            <Badge variant={analysis.severity.toLowerCase() as 's1' | 's2' | 's3' | 's4'}>
              {analysis.severity}
            </Badge>
          </div>
          
          <div className="grid gap-2 text-sm">
            <div>
              <span className="text-muted-foreground">Root Cause:</span>
              <p>{analysis.root_cause}</p>
            </div>
            <div>
              <span className="text-muted-foreground">Impact:</span>
              <p>{analysis.impact}</p>
            </div>
            <div>
              <span className="text-muted-foreground">Suggested Action:</span>
              <p>{analysis.suggested_action}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

function AlertPreviewData({ data }: { data: Record<string, unknown> }) {
  const alerts = (data.alerts || []) as Array<{
    title: string
    severity: string
    description: string
    affected_orgs: string[]
    slack_preview: { blocks: Array<{ type: string; text: string }> }
    linear_preview: { title: string; description: string; labels: string[] }
  }>
  
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {data.total_alerts as number} alert(s) would be created
      </p>
      
      {alerts.map((alert, idx) => (
        <div key={idx} className="border border-border rounded-lg overflow-hidden">
          <div className="p-4 bg-muted/30">
            <div className="flex items-center gap-2 mb-2">
              <Badge variant={alert.severity.toLowerCase() as 's1' | 's2' | 's3' | 's4'}>
                {alert.severity}
              </Badge>
              <span className="text-sm font-medium">{alert.title}</span>
            </div>
            <p className="text-sm text-muted-foreground">{alert.description}</p>
          </div>
          
          <div className="grid md:grid-cols-2 divide-x divide-border">
            {/* Slack Preview */}
            <div className="p-4">
              <h5 className="text-xs font-mono uppercase text-muted-foreground mb-2">
                Slack Preview
              </h5>
              <div className="bg-[#1a1d21] rounded p-3 space-y-2">
                {alert.slack_preview.blocks.map((block, bIdx) => (
                  <div key={bIdx} className={cn(
                    "text-sm",
                    block.type === 'header' && "font-semibold",
                    block.type === 'context' && "text-xs text-gray-400"
                  )}>
                    {block.text}
                  </div>
                ))}
              </div>
            </div>
            
            {/* Linear Preview */}
            <div className="p-4">
              <h5 className="text-xs font-mono uppercase text-muted-foreground mb-2">
                Linear Ticket Preview
              </h5>
              <div className="space-y-2">
                <p className="text-sm font-medium">{alert.linear_preview.title}</p>
                <div className="flex gap-1">
                  {alert.linear_preview.labels.map((label, lIdx) => (
                    <Badge key={lIdx} variant="outline" className="text-xs">
                      {label}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
