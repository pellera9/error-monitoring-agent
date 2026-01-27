import { useState, useEffect } from 'react'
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
  autoExpand?: boolean  // Whether to auto-expand when running
  forceOpen?: boolean   // Force the card to stay open
  autoCollapse?: boolean // Whether to auto-collapse when completed
}

export function StepCard({ step, isActive, autoExpand = false, forceOpen = false, autoCollapse = false }: StepCardProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [wasAutoExpanded, setWasAutoExpanded] = useState(false)

  // Auto-expand when step starts running (if autoExpand is enabled)
  useEffect(() => {
    if (autoExpand && step.status === 'running' && step.data && !wasAutoExpanded) {
      setIsOpen(true)
      setWasAutoExpanded(true)
    }
  }, [autoExpand, step.status, step.data, wasAutoExpanded])

  // Auto-collapse when step completes (if autoCollapse is enabled and not forceOpen)
  useEffect(() => {
    if (autoCollapse && step.status === 'completed' && wasAutoExpanded && !forceOpen) {
      setIsOpen(false)
    }
  }, [autoCollapse, step.status, wasAutoExpanded, forceOpen])

  // Handle forceOpen (for the final step)
  useEffect(() => {
    if (forceOpen && step.data) {
      setIsOpen(true)
    }
  }, [forceOpen, step.data])

  // Reset wasAutoExpanded when pipeline restarts (step goes back to pending)
  useEffect(() => {
    if (step.status === 'pending') {
      setWasAutoExpanded(false)
      setIsOpen(false)
    }
  }, [step.status])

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
          <CardContent className="p-0">
            <div className="max-h-[50vh] overflow-y-auto p-6 pt-0">
              {step.data && (
                <div className="space-y-4">
                  {/* Step-specific content rendering */}
                  <StepDataRenderer stepId={step.id} data={step.data} />
                  
                  {/* Reasoning section */}
                  {step.reasoning && (
                    <div className="mt-4 pt-4 border-t border-border">
                      <div className="rounded-lg border border-purple-500/20 bg-gradient-to-br from-purple-500/5 to-blue-500/5 overflow-hidden">
                        {/* Header */}
                        <div className="flex items-center gap-2 px-3 py-2 bg-purple-500/10 border-b border-purple-500/20">
                          <SparklesIcon className="h-4 w-4 text-purple-400" />
                          <span className="text-xs font-medium text-purple-300">AI Reasoning</span>
                        </div>
                        {/* Content */}
                        <div className="p-3">
                          <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
                            {step.reasoning}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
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
  
  // Stagger class helper
  const getStaggerClass = (idx: number) => `stagger-${Math.min(idx + 1, 10)}`
  
  return (
    <div className="space-y-3">
      {/* Stats bar */}
      <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg animate-fade-in">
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
      <div className="bg-[#0d1117] rounded-lg border border-[#30363d] overflow-hidden font-mono text-[12px] animate-fade-in stagger-1">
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
                "animate-fade-in",
                getStaggerClass(idx + 2),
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

  // Parse reduction string like "15 errors → 3 clusters"
  const reductionText = data.reduction as string || ''
  const reductionMatch = reductionText.match(/(\d+)\s*errors?\s*→\s*(\d+)\s*clusters?/i)
  const originalCount = reductionMatch ? parseInt(reductionMatch[1]) : clusters.reduce((sum, c) => sum + c.error_count, 0)
  const clusterCount = reductionMatch ? parseInt(reductionMatch[2]) : clusters.length
  const reductionPercent = originalCount > 0 ? Math.round((1 - clusterCount / originalCount) * 100) : 0

  // Find max error count for relative sizing
  const maxErrors = Math.max(...clusters.map(c => c.error_count), 1)

  // Color palette for clusters
  const clusterColors = [
    { bg: 'bg-blue-500/20', border: 'border-blue-500/40', text: 'text-blue-400', bar: 'bg-blue-500' },
    { bg: 'bg-purple-500/20', border: 'border-purple-500/40', text: 'text-purple-400', bar: 'bg-purple-500' },
    { bg: 'bg-emerald-500/20', border: 'border-emerald-500/40', text: 'text-emerald-400', bar: 'bg-emerald-500' },
    { bg: 'bg-orange-500/20', border: 'border-orange-500/40', text: 'text-orange-400', bar: 'bg-orange-500' },
    { bg: 'bg-pink-500/20', border: 'border-pink-500/40', text: 'text-pink-400', bar: 'bg-pink-500' },
  ]
  
  // Stagger class helper
  const getStaggerClass = (idx: number) => `stagger-${Math.min(idx + 1, 10)}`
  
  return (
    <div className="space-y-4">
      {/* Reduction visualization */}
      <div className="p-4 bg-gradient-to-r from-muted/50 to-muted/20 rounded-lg border border-border animate-fade-in">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            {/* Before */}
            <div className="text-center">
              <div className="text-2xl font-bold">{originalCount}</div>
              <div className="text-xs text-muted-foreground">raw errors</div>
            </div>
            
            {/* Arrow with animation hint */}
            <div className="flex items-center gap-2 px-3">
              <div className="flex gap-0.5">
                <div className="w-8 h-0.5 bg-muted-foreground/30 rounded" />
                <div className="w-2 h-0.5 bg-muted-foreground/50 rounded" />
              </div>
              <ClusterIcon className="h-5 w-5 text-primary" />
              <div className="flex gap-0.5">
                <div className="w-2 h-0.5 bg-primary/50 rounded" />
                <div className="w-8 h-0.5 bg-primary/30 rounded" />
              </div>
            </div>
            
            {/* After */}
            <div className="text-center">
              <div className="text-2xl font-bold text-primary">{clusterCount}</div>
              <div className="text-xs text-muted-foreground">clusters</div>
            </div>
          </div>

          {/* Reduction percentage */}
          <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 rounded-full border border-emerald-500/30">
            <TrendingDownIcon className="h-4 w-4 text-emerald-500" />
            <span className="text-sm font-medium text-emerald-500">{reductionPercent}% reduction</span>
          </div>
        </div>
      </div>

      {/* Clusters list */}
      <div className="space-y-3 animate-fade-in stagger-1">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="font-medium">Identified Clusters</span>
          <span className="text-xs px-1.5 py-0.5 bg-muted rounded">{clusters.length}</span>
        </div>

        {clusters.map((cluster, idx) => {
          const colors = clusterColors[idx % clusterColors.length]
          const barWidth = (cluster.error_count / maxErrors) * 100

          return (
            <div 
              key={idx} 
              className={cn(
                "rounded-lg border overflow-hidden animate-fade-in",
                getStaggerClass(idx + 2),
                colors.border,
                colors.bg
              )}
            >
              {/* Cluster header */}
              <div className="p-3">
                <div className="flex items-start gap-3">
                  {/* Cluster number badge */}
                  <div className={cn(
                    "w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0",
                    colors.bar,
                    "text-white"
                  )}>
                    {idx + 1}
                  </div>

                  <div className="flex-1 min-w-0">
                    {/* Signature */}
                    <p className="text-sm font-medium mb-2 leading-snug">{cluster.signature}</p>
                    
                    {/* Stats row */}
                    <div className="flex items-center gap-4">
                      {/* Error count with bar */}
                      <div className="flex items-center gap-2 flex-1 max-w-[200px]">
                        <span className="text-xs text-muted-foreground whitespace-nowrap">
                          {cluster.error_count} error{cluster.error_count !== 1 ? 's' : ''}
                        </span>
                        <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                          <div 
                            className={cn("h-full rounded-full transition-all", colors.bar)}
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>
                      </div>

                      {/* Orgs affected */}
                      <div className="flex items-center gap-1.5">
                        <BuildingIcon className="h-3 w-3 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">
                          {cluster.affected_orgs.length} org{cluster.affected_orgs.length !== 1 ? 's' : ''}
                        </span>
                      </div>
                    </div>

                    {/* Affected orgs chips */}
                    {cluster.affected_orgs.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {cluster.affected_orgs.slice(0, 4).map((org, orgIdx) => (
                          <span 
                            key={orgIdx}
                            className="text-[10px] px-1.5 py-0.5 bg-background/50 rounded text-muted-foreground"
                          >
                            {org}
                          </span>
                        ))}
                        {cluster.affected_orgs.length > 4 && (
                          <span className="text-[10px] px-1.5 py-0.5 text-muted-foreground">
                            +{cluster.affected_orgs.length - 4}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// Cluster icon component
function ClusterIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <circle cx="19" cy="5" r="2" />
      <circle cx="5" cy="5" r="2" />
      <circle cx="19" cy="19" r="2" />
      <circle cx="5" cy="19" r="2" />
      <line x1="12" y1="9" x2="12" y2="5" />
      <line x1="6.5" y1="6.5" x2="9.5" y2="9.5" />
      <line x1="14.5" y1="14.5" x2="17.5" y2="17.5" />
      <line x1="6.5" y1="17.5" x2="9.5" y2="14.5" />
    </svg>
  )
}

// Trending down icon component
function TrendingDownIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 18 13.5 8.5 8.5 13.5 1 6" />
      <polyline points="17 18 23 18 23 12" />
    </svg>
  )
}

// Sparkles icon component
function SparklesIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l1.912 5.813a2 2 0 001.275 1.275L21 12l-5.813 1.912a2 2 0 00-1.275 1.275L12 21l-1.912-5.813a2 2 0 00-1.275-1.275L3 12l5.813-1.912a2 2 0 001.275-1.275L12 3z" />
      <path d="M5 3v4" />
      <path d="M3 5h4" />
      <path d="M19 17v4" />
      <path d="M17 19h4" />
    </svg>
  )
}

function ContextSearchData({ data }: { data: Record<string, unknown> }) {
  const results = (data.results || []) as Array<{
    cluster_signature: string
    context: {
      code_snippets?: Array<{ title: string; content: string; source: string }>
      related_tickets?: Array<{ title: string; content: string }>
      documentation?: Array<{ title: string; content: string; source: string }>
      is_mock?: boolean
    }
  }>

  const isMock = results[0]?.context?.is_mock
  
  // Count total context items found
  const totalCode = results.reduce((sum, r) => sum + (r.context.code_snippets?.length || 0), 0)
  const totalTickets = results.reduce((sum, r) => sum + (r.context.related_tickets?.length || 0), 0)
  const totalDocs = results.reduce((sum, r) => sum + (r.context.documentation?.length || 0), 0)
  
  // Stagger class helper
  const getStaggerClass = (idx: number) => `stagger-${Math.min(idx + 1, 10)}`
  
  return (
    <div className="space-y-4">
      {/* Search summary header */}
      <div className="p-4 bg-gradient-to-r from-cyan-500/10 to-blue-500/10 rounded-lg border border-cyan-500/20 animate-fade-in">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <SearchIcon className="h-5 w-5 text-cyan-400" />
            <span className="font-medium">Context Search via Airweave</span>
          </div>
          {isMock && (
            <span className="text-xs px-2 py-1 bg-yellow-500/20 text-yellow-400 rounded-full border border-yellow-500/30">
              Demo Data
            </span>
          )}
        </div>
        
        {/* Sources searched */}
        <div className="flex flex-wrap gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-background/50 rounded-md border border-border animate-fade-in stagger-1">
            <CodeIcon className="h-4 w-4 text-emerald-400" />
            <span className="text-sm">Code</span>
            <span className="text-xs px-1.5 py-0.5 bg-emerald-500/20 text-emerald-400 rounded">
              {totalCode} found
            </span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-background/50 rounded-md border border-border animate-fade-in stagger-2">
            <LinearIcon className="h-4 w-4 text-purple-400" />
            <span className="text-sm">Tickets</span>
            <span className="text-xs px-1.5 py-0.5 bg-purple-500/20 text-purple-400 rounded">
              {totalTickets} found
            </span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-background/50 rounded-md border border-border animate-fade-in stagger-3">
            <SlackIcon className="h-4 w-4 text-[#E01E5A]" />
            <span className="text-sm">Slack</span>
            <span className="text-xs px-1.5 py-0.5 bg-pink-500/20 text-pink-400 rounded">
              {totalDocs} found
            </span>
          </div>
        </div>
      </div>

      {/* Results per cluster */}
      {results.map((result, idx) => (
        <div key={idx} className={cn("border border-border rounded-lg overflow-hidden animate-fade-in", getStaggerClass(idx + 4))}>
          {/* Cluster header */}
          <div className="px-4 py-3 bg-muted/30 border-b border-border">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded-full bg-primary/20 flex items-center justify-center">
                <span className="text-xs font-bold text-primary">{idx + 1}</span>
              </div>
              <h4 className="text-sm font-medium flex-1">{result.cluster_signature}</h4>
            </div>
          </div>

          <div className="p-4 space-y-4">
            {/* Code snippets */}
            {result.context.code_snippets && result.context.code_snippets.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <CodeIcon className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="font-medium uppercase tracking-wide">Related Code</span>
                </div>
                
                {result.context.code_snippets.map((snippet, sIdx) => (
                  <div key={sIdx} className="rounded-lg border border-[#30363d] overflow-hidden bg-[#0d1117]">
                    {/* File header */}
                    <div className="flex items-center gap-2 px-3 py-2 bg-[#161b22] border-b border-[#30363d]">
                      <FileCodeIcon className="h-4 w-4 text-gray-400" />
                      <span className="text-xs font-mono text-gray-300">{snippet.title}</span>
                      <span className="ml-auto text-[10px] px-1.5 py-0.5 bg-emerald-500/20 text-emerald-400 rounded">
                        {snippet.source}
                      </span>
                    </div>
                    {/* Code content */}
                    <pre className="p-3 text-xs font-mono text-gray-300 overflow-x-auto leading-relaxed">
                      {snippet.content.slice(0, 400)}
                      {snippet.content.length > 400 && (
                        <span className="text-gray-500">... more</span>
                      )}
                    </pre>
                  </div>
                ))}
              </div>
            )}

            {/* Related tickets */}
            {result.context.related_tickets && result.context.related_tickets.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <LinearIcon className="h-3.5 w-3.5 text-purple-400" />
                  <span className="font-medium uppercase tracking-wide">Related Tickets</span>
                </div>
                
                {result.context.related_tickets.map((ticket, tIdx) => (
                  <div key={tIdx} className="rounded-lg border border-purple-500/20 bg-purple-500/5 overflow-hidden">
                    <div className="p-3">
                      <div className="flex items-center gap-2 mb-2">
                        <LinearIcon className="h-4 w-4 text-purple-400" />
                        <span className="text-xs text-purple-400 font-mono">
                          ENG-{Math.floor(Math.random() * 9000) + 1000}
                        </span>
                        <span className="text-xs px-1.5 py-0.5 bg-green-500/20 text-green-400 rounded">
                          Resolved
                        </span>
                      </div>
                      <p className="text-sm font-medium mb-1">{ticket.title}</p>
                      <p className="text-xs text-muted-foreground line-clamp-2">{ticket.content}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Slack Threads */}
            {result.context.documentation && result.context.documentation.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <SlackIcon className="h-3.5 w-3.5 text-[#E01E5A]" />
                  <span className="font-medium uppercase tracking-wide">Slack Threads</span>
                </div>
                
                {result.context.documentation.map((doc, dIdx) => (
                  <div key={dIdx} className="rounded-lg border border-[#E01E5A]/20 bg-[#E01E5A]/5 overflow-hidden">
                    <div className="px-3 py-2 bg-[#1a1d21] border-b border-[#E01E5A]/20">
                      <div className="flex items-center gap-2">
                        <SlackIcon className="h-4 w-4 text-[#E01E5A]" />
                        <span className="text-sm font-medium text-white">{doc.title}</span>
                      </div>
                    </div>
                    <div className="p-3 bg-[#1a1d21]/50">
                      <p className="text-xs text-gray-300 leading-relaxed">{doc.content}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Empty state */}
            {!result.context.code_snippets?.length && 
             !result.context.related_tickets?.length && 
             !result.context.documentation?.length && (
              <p className="text-sm text-muted-foreground text-center py-4">
                No additional context found for this cluster
              </p>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}

// Search icon component
function SearchIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  )
}

// Code icon component
function CodeIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="16 18 22 12 16 6" />
      <polyline points="8 6 2 12 8 18" />
    </svg>
  )
}

// File code icon component
function FileCodeIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
      <polyline points="14 2 14 8 20 8" />
      <path d="m10 13-2 2 2 2" />
      <path d="m14 17 2-2-2-2" />
    </svg>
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
    status?: string
  }>

  // Count severities
  const severityCounts = analyses.reduce((acc, a) => {
    acc[a.severity] = (acc[a.severity] || 0) + 1
    return acc
  }, {} as Record<string, number>)

  const severityConfig: Record<string, { bg: string; border: string; text: string; icon: string; label: string }> = {
    S1: { bg: 'bg-red-500/10', border: 'border-red-500/30', text: 'text-red-500', icon: '🔴', label: 'Critical' },
    S2: { bg: 'bg-orange-500/10', border: 'border-orange-500/30', text: 'text-orange-500', icon: '🟠', label: 'High' },
    S3: { bg: 'bg-yellow-500/10', border: 'border-yellow-500/30', text: 'text-yellow-500', icon: '🟡', label: 'Medium' },
    S4: { bg: 'bg-blue-500/10', border: 'border-blue-500/30', text: 'text-blue-500', icon: '🔵', label: 'Low' },
  }
  
  // Stagger class helper
  const getStaggerClass = (idx: number) => `stagger-${Math.min(idx + 1, 10)}`
  
  return (
    <div className="space-y-4">
      {/* Severity summary */}
      <div className="p-4 bg-gradient-to-r from-amber-500/10 to-red-500/10 rounded-lg border border-amber-500/20 animate-fade-in">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <ShieldAlertIcon className="h-5 w-5 text-amber-400" />
            <span className="font-medium">Severity Analysis</span>
          </div>
          <span className="text-sm text-muted-foreground">{analyses.length} issue{analyses.length !== 1 ? 's' : ''} analyzed</span>
        </div>

        {/* Severity distribution */}
        <div className="flex gap-3">
          {(['S1', 'S2', 'S3', 'S4'] as const).map((sev, sevIdx) => {
            const count = severityCounts[sev] || 0
            const config = severityConfig[sev]
            return (
              <div 
                key={sev}
                className={cn(
                  "flex items-center gap-2 px-3 py-1.5 rounded-md border animate-fade-in",
                  getStaggerClass(sevIdx + 1),
                  count > 0 ? `${config.bg} ${config.border}` : "bg-muted/30 border-border opacity-50"
                )}
              >
                <span>{config.icon}</span>
                <span className={cn("text-sm font-medium", count > 0 ? config.text : "text-muted-foreground")}>
                  {sev}
                </span>
                <span className={cn(
                  "text-xs px-1.5 py-0.5 rounded-full",
                  count > 0 ? `${config.bg} ${config.text}` : "bg-muted text-muted-foreground"
                )}>
                  {count}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Individual analyses */}
      {analyses.map((analysis, idx) => {
        const config = severityConfig[analysis.severity] || severityConfig.S4
        
        return (
          <div 
            key={idx} 
            className={cn(
              "rounded-lg border overflow-hidden animate-fade-in",
              getStaggerClass(idx + 5),
              config.border,
              config.bg
            )}
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-inherit bg-background/50">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <div className={cn(
                    "w-8 h-8 rounded-lg flex items-center justify-center text-lg flex-shrink-0",
                    config.bg, config.border, "border"
                  )}>
                    {config.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-medium leading-tight mb-1">{analysis.signature}</h4>
                    <div className="flex items-center gap-2">
                      <span className={cn(
                        "text-xs px-2 py-0.5 rounded-full font-medium",
                        config.bg, config.text, config.border, "border"
                      )}>
                        {analysis.severity} - {config.label}
                      </span>
                      {analysis.status && (
                        <span className={cn(
                          "text-xs px-2 py-0.5 rounded-full",
                          analysis.status === 'NEW' && "bg-green-500/20 text-green-400 border border-green-500/30",
                          analysis.status === 'REGRESSION' && "bg-red-500/20 text-red-400 border border-red-500/30",
                          analysis.status === 'ONGOING' && "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                        )}>
                          {analysis.status}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Content */}
            <div className="p-4 space-y-4">
              {/* Root Cause */}
              <div className="flex gap-3">
                <div className="w-8 h-8 rounded-lg bg-red-500/10 border border-red-500/20 flex items-center justify-center flex-shrink-0">
                  <TargetIcon className="h-4 w-4 text-red-400" />
                </div>
                <div className="flex-1">
                  <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Root Cause</div>
                  <p className="text-sm">{analysis.root_cause}</p>
                </div>
              </div>

              {/* Impact */}
              <div className="flex gap-3">
                <div className="w-8 h-8 rounded-lg bg-orange-500/10 border border-orange-500/20 flex items-center justify-center flex-shrink-0">
                  <ZapIcon className="h-4 w-4 text-orange-400" />
                </div>
                <div className="flex-1">
                  <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Impact</div>
                  <p className="text-sm">{analysis.impact}</p>
                </div>
              </div>

              {/* Suggested Action */}
              <div className="flex gap-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center flex-shrink-0">
                  <LightbulbIcon className="h-4 w-4 text-emerald-400" />
                </div>
                <div className="flex-1">
                  <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Suggested Action</div>
                  <p className="text-sm">{analysis.suggested_action}</p>
                </div>
              </div>

              {/* Affected Orgs */}
              {analysis.affected_orgs && analysis.affected_orgs.length > 0 && (
                <div className="pt-3 border-t border-inherit">
                  <div className="flex items-center gap-2 mb-2">
                    <BuildingIcon className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Affected Organizations ({analysis.affected_orgs.length})
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.affected_orgs.slice(0, 5).map((org, orgIdx) => (
                      <span 
                        key={orgIdx}
                        className="text-xs px-2 py-1 bg-background/50 rounded border border-border"
                      >
                        {org}
                      </span>
                    ))}
                    {analysis.affected_orgs.length > 5 && (
                      <span className="text-xs px-2 py-1 text-muted-foreground">
                        +{analysis.affected_orgs.length - 5} more
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// Shield alert icon component
function ShieldAlertIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </svg>
  )
}

// Target icon component
function TargetIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  )
}

// Zap icon component
function ZapIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  )
}

// Lightbulb icon component
function LightbulbIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
      <path d="M9 18h6" />
      <path d="M10 22h4" />
    </svg>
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

  // Stagger class helper
  const getStaggerClass = (idx: number) => `stagger-${Math.min(idx + 1, 10)}`
  
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground animate-fade-in">
        {data.total_alerts as number} alert(s) would be created
      </p>
      
      {alerts.map((alert, idx) => (
        <div key={idx} className={cn("space-y-4 animate-fade-in", getStaggerClass(idx + 1))}>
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
