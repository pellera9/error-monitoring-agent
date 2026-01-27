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
    timestamp?: string
    line?: number
  }>

  const errorCount = errors.filter(e => e.level === 'ERROR').length
  const warningCount = errors.filter(e => e.level === 'WARNING').length
  const orgsAffected = (data.orgs_affected as string[]) || []

  // Generate fake timestamps for demo
  const getTimestamp = (idx: number) => {
    const now = new Date()
    now.setMinutes(now.getMinutes() - idx * 2)
    return now.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })
  }

  const levelColors: Record<string, string> = {
    ERROR: 'text-red-400',
    WARNING: 'text-yellow-400',
    INFO: 'text-blue-400',
    DEBUG: 'text-gray-400',
  }

  const levelBgColors: Record<string, string> = {
    ERROR: 'bg-red-500/20 border-red-500/30',
    WARNING: 'bg-yellow-500/20 border-yellow-500/30',
    INFO: 'bg-blue-500/20 border-blue-500/30',
    DEBUG: 'bg-gray-500/20 border-gray-500/30',
  }
  
  return (
    <div className="space-y-3">
      {/* Stats bar */}
      <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            <span className="text-sm font-medium">{errorCount} errors</span>
          </div>
          {warningCount > 0 && (
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-yellow-500" />
              <span className="text-sm font-medium">{warningCount} warnings</span>
            </div>
          )}
          <div className="h-4 w-px bg-border" />
          <span className="text-sm text-muted-foreground">
            {orgsAffected.length} org{orgsAffected.length !== 1 ? 's' : ''} affected
          </span>
        </div>
        <div className="ml-auto text-xs text-muted-foreground">
          Last 5 minutes
        </div>
      </div>

      {/* Log viewer style container */}
      <div className="bg-[#0d1117] rounded-lg border border-[#30363d] overflow-hidden font-mono text-[12px]">
        {/* Header bar */}
        <div className="flex items-center gap-2 px-3 py-2 bg-[#161b22] border-b border-[#30363d] text-gray-400">
          <TerminalIcon className="h-3.5 w-3.5" />
          <span>Application Logs</span>
          <span className="ml-auto text-[10px]">{errors.length} entries</span>
        </div>

        {/* Log entries */}
        <div className="max-h-72 overflow-y-auto">
          {errors.slice(0, 8).map((error, idx) => (
            <div 
              key={error.id || idx} 
              className={cn(
                "flex items-start gap-3 px-3 py-2 border-b border-[#21262d] hover:bg-[#161b22] transition-colors",
                idx === 0 && "bg-[#161b22]"
              )}
            >
              {/* Timestamp */}
              <span className="text-gray-500 flex-shrink-0 tabular-nums">
                {error.timestamp || getTimestamp(idx)}
              </span>

              {/* Level badge */}
              <span className={cn(
                "px-1.5 py-0.5 rounded text-[10px] font-semibold flex-shrink-0 border",
                levelBgColors[error.level] || levelBgColors.ERROR
              )}>
                <span className={levelColors[error.level] || levelColors.ERROR}>
                  {error.level}
                </span>
              </span>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-cyan-400">{error.module}</span>
                  <span className="text-gray-500">→</span>
                  <span className="text-purple-400">{error.function}</span>
                  {error.line && (
                    <>
                      <span className="text-gray-500">:</span>
                      <span className="text-orange-400">{error.line}</span>
                    </>
                  )}
                </div>
                <p className="text-gray-300 truncate">{error.message}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[10px] px-1.5 py-0.5 bg-[#21262d] rounded text-gray-400">
                    org:{error.org_name}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        {errors.length > 8 && (
          <div className="px-3 py-2 bg-[#161b22] border-t border-[#30363d] text-center text-gray-500">
            + {errors.length - 8} more entries
          </div>
        )}
      </div>

      {/* Affected orgs breakdown */}
      {orgsAffected.length > 0 && (
        <div className="border border-border rounded-lg overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 bg-muted/30 border-b border-border">
            <div className="flex items-center gap-2">
              <BuildingIcon className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">Affected Organizations</span>
            </div>
            <span className="text-xs text-muted-foreground">{orgsAffected.length} total</span>
          </div>
          <div className="p-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {orgsAffected.slice(0, 6).map((org, idx) => {
                // Count errors for this org
                const orgErrorCount = errors.filter(e => e.org_name === org).length
                const isHighImpact = orgErrorCount >= 3
                
                return (
                  <div 
                    key={idx}
                    className={cn(
                      "flex items-center justify-between px-3 py-2 rounded-md border",
                      isHighImpact 
                        ? "bg-red-500/10 border-red-500/30" 
                        : "bg-muted/30 border-border"
                    )}
                  >
                    <span className={cn(
                      "text-sm font-medium truncate",
                      isHighImpact && "text-red-400"
                    )}>
                      {org}
                    </span>
                    <span className={cn(
                      "text-xs px-1.5 py-0.5 rounded-full ml-2 flex-shrink-0",
                      isHighImpact 
                        ? "bg-red-500/20 text-red-400" 
                        : "bg-muted text-muted-foreground"
                    )}>
                      {orgErrorCount}
                    </span>
                  </div>
                )
              })}
            </div>
            {orgsAffected.length > 6 && (
              <p className="text-xs text-muted-foreground text-center mt-3">
                + {orgsAffected.length - 6} more organizations
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// Building icon component
function BuildingIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="2" width="16" height="20" rx="2" ry="2" />
      <path d="M9 22v-4h6v4" />
      <path d="M8 6h.01" />
      <path d="M16 6h.01" />
      <path d="M12 6h.01" />
      <path d="M12 10h.01" />
      <path d="M12 14h.01" />
      <path d="M16 10h.01" />
      <path d="M16 14h.01" />
      <path d="M8 10h.01" />
      <path d="M8 14h.01" />
    </svg>
  )
}

// Terminal icon component
function TerminalIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="4 17 10 11 4 5" />
      <line x1="12" y1="19" x2="20" y2="19" />
    </svg>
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
              <Badge variant="outline" className="text-xs mb-1 flex items-center gap-1 w-fit">
                <LinearIcon className="h-3 w-3" />
                Linear
              </Badge>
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

  const severityEmoji: Record<string, string> = {
    S1: '🔴',
    S2: '🟠', 
    S3: '🟡',
    S4: '🔵',
  }

  const priorityColors: Record<string, string> = {
    S1: 'bg-red-500',
    S2: 'bg-orange-500',
    S3: 'bg-yellow-500',
    S4: 'bg-blue-500',
  }
  
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        {data.total_alerts as number} alert(s) would be created
      </p>
      
      {alerts.map((alert, idx) => (
        <div key={idx} className="space-y-4">
          {/* Alert Summary */}
          <div className="flex items-center gap-2">
            <Badge variant={alert.severity.toLowerCase() as 's1' | 's2' | 's3' | 's4'}>
              {alert.severity}
            </Badge>
            <span className="text-sm font-medium">{alert.title}</span>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {/* Slack Preview - Realistic */}
            <div>
              <h5 className="text-xs font-mono uppercase text-muted-foreground mb-2 flex items-center gap-2">
                <SlackIcon className="h-4 w-4" />
                Slack Message
              </h5>
              <div className="bg-[#1a1d21] rounded-lg overflow-hidden text-[13px] font-[Lato,sans-serif] min-h-[280px]">
                {/* Slack message header */}
                <div className="flex items-start gap-2 p-3 pb-0">
                  <div className="w-9 h-9 rounded bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                    E
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">Error Monitor</span>
                      <span className="text-[11px] text-gray-500">APP</span>
                      <span className="text-[11px] text-gray-500">12:34 PM</span>
                    </div>
                  </div>
                </div>

                {/* Slack message content */}
                <div className="px-3 pb-3 pl-14">
                  {/* Header block */}
                  <div className="text-white font-bold text-[15px] mb-2">
                    {severityEmoji[alert.severity]} {alert.severity}: {alert.title.slice(0, 50)}
                  </div>
                  
                  {/* Section with colored border */}
                  <div className="border-l-4 border-l-[#e01e5a] pl-3 py-1 mb-3">
                    <div className="text-gray-300 text-[13px] leading-relaxed">
                      <span className="font-semibold text-white">Root Cause:</span> {alert.description.slice(0, 100)}...
                    </div>
                  </div>

                  {/* Fields */}
                  <div className="grid grid-cols-2 gap-2 mb-3 text-[12px]">
                    <div>
                      <div className="text-gray-500">Severity</div>
                      <div className="text-white">{alert.severity}</div>
                    </div>
                    <div>
                      <div className="text-gray-500">Affected</div>
                      <div className="text-white">{alert.affected_orgs?.length || 0} orgs</div>
                    </div>
                  </div>

                  {/* Context */}
                  <div className="text-gray-500 text-[11px] mb-3">
                    Orgs: {alert.affected_orgs?.slice(0, 3).join(', ')}
                  </div>

                  {/* Buttons */}
                  <div className="flex gap-2">
                    <button className="px-3 py-1.5 bg-[#2c2d30] text-white text-[12px] rounded border border-gray-600 hover:bg-[#3c3d40]">
                      Mute 1h
                    </button>
                    <button className="px-3 py-1.5 bg-[#2c2d30] text-white text-[12px] rounded border border-gray-600 hover:bg-[#3c3d40]">
                      Mute 8h
                    </button>
                    <button className="px-3 py-1.5 bg-[#2c2d30] text-white text-[12px] rounded border border-gray-600 hover:bg-[#3c3d40]">
                      Mute 24h
                    </button>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Linear Preview - Realistic */}
            <div>
              <h5 className="text-xs font-mono uppercase text-muted-foreground mb-2 flex items-center gap-2">
                <LinearIcon className="h-4 w-4" />
                Linear Issue
              </h5>
              <div className="bg-white dark:bg-[#1f2023] rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden text-[13px] min-h-[280px]">
                {/* Linear issue header */}
                <div className="p-4 border-b border-gray-100 dark:border-gray-700">
                  <div className="flex items-center gap-2 mb-2">
                    {/* Priority indicator */}
                    <div className={cn("w-3 h-3 rounded-sm", priorityColors[alert.severity])} />
                    {/* Issue ID */}
                    <span className="text-gray-500 dark:text-gray-400 text-[12px] font-mono">
                      ENG-{Math.floor(Math.random() * 9000) + 1000}
                    </span>
                    {/* Status */}
                    <span className="px-2 py-0.5 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 text-[11px] rounded-full">
                      Triage
                    </span>
                  </div>
                  <h3 className="font-semibold text-gray-900 dark:text-white text-[14px] leading-tight">
                    [{alert.severity}] {alert.title.slice(0, 60)}
                  </h3>
                </div>

                {/* Linear issue body */}
                <div className="p-4">
                  <p className="text-gray-600 dark:text-gray-300 text-[13px] leading-relaxed mb-3 line-clamp-3">
                    {alert.description}
                  </p>

                  {/* Labels */}
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    <span className="px-2 py-0.5 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 text-[11px] rounded">
                      bug
                    </span>
                    <span className="px-2 py-0.5 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400 text-[11px] rounded">
                      monitoring
                    </span>
                    <span className={cn(
                      "px-2 py-0.5 text-[11px] rounded",
                      alert.severity === 'S1' && "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400",
                      alert.severity === 'S2' && "bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400",
                      alert.severity === 'S3' && "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400",
                      alert.severity === 'S4' && "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400",
                    )}>
                      {alert.severity.toLowerCase()}
                    </span>
                  </div>

                  {/* Meta */}
                  <div className="flex items-center gap-4 text-[11px] text-gray-500 dark:text-gray-400">
                    <span>Created just now</span>
                    <span>•</span>
                    <span>No assignee</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          
          {idx < alerts.length - 1 && <div className="border-b border-border" />}
        </div>
      ))}
    </div>
  )
}

// Slack icon component
function SlackIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zm1.271 0a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313zM8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zm0 1.271a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312zm10.124 2.521a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.52 2.521h-2.522V8.834zm-1.268 0a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312zm-2.523 10.124a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.52v-2.522h2.52zm0-1.268a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z"/>
    </svg>
  )
}

// Linear icon component  
function LinearIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M3.03509 12.9431C3.24245 14.9227 4.10472 16.8468 5.62188 18.364C7.13904 19.8811 9.0631 20.7434 11.0428 20.9508L3.03509 12.9431Z"/>
      <path d="M3 11.4938L12.4921 20.9858C13.2976 20.9407 14.0981 20.7879 14.8704 20.5273L3.4585 9.11548C3.19793 9.88771 3.0451 10.6883 3 11.4938Z"/>
      <path d="M3.86722 8.10999L15.8758 20.1186C16.4988 19.8201 17.0946 19.4458 17.6493 18.9956L4.99021 6.33659C4.54006 6.89125 4.16573 7.487 3.86722 8.10999Z"/>
      <path d="M5.66301 5.59517C9.18091 2.12137 14.8488 2.135 18.3498 5.63604C21.8508 9.13708 21.8645 14.8049 18.3907 18.3228L5.66301 5.59517Z"/>
    </svg>
  )
}
