import { StepCard } from './step-card'

interface PipelineStep {
  id: string
  name: string
  status: 'pending' | 'running' | 'completed' | 'error'
  data?: Record<string, unknown>
  reasoning?: string
  duration_ms?: number
}

interface PipelineState {
  run_id: string
  status: 'idle' | 'running' | 'completed' | 'error'
  current_step: number
  steps: PipelineStep[]
  started_at?: string
  completed_at?: string
}

interface PipelineVisualizerProps {
  state: PipelineState | null
}

export function PipelineVisualizer({ state }: PipelineVisualizerProps) {
  if (!state) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
        <p className="text-lg">No pipeline running</p>
        <p className="text-sm">Click "Run Demo" to start the error monitoring pipeline</p>
      </div>
    )
  }

  const totalDuration = state.steps.reduce((acc, step) => acc + (step.duration_ms || 0), 0)

  return (
    <div className="space-y-6">
      {/* Progress indicator */}
      <div className="flex items-center gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            {state.steps.map((step, idx) => {
              const isCompleted = step.status === 'completed'
              const isRunning = step.status === 'running'
              const isPending = step.status === 'pending'
              
              return (
                <div key={step.id} className="flex items-center">
                  <div
                    className={`h-2 rounded-full transition-all duration-500 ${
                      isCompleted
                        ? 'bg-primary w-8'
                        : isRunning
                        ? 'bg-primary w-12 animate-pulse'
                        : 'bg-muted w-6'
                    }`}
                  />
                  {idx < state.steps.length - 1 && (
                    <div className={`h-0.5 w-2 ${isPending ? 'bg-muted' : 'bg-primary/50'}`} />
                  )}
                </div>
              )
            })}
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>
              Step {state.current_step + 1} of {state.steps.length}
            </span>
            {totalDuration > 0 && (
              <span>Total: {(totalDuration / 1000).toFixed(1)}s</span>
            )}
          </div>
        </div>
        
        <StatusBadge status={state.status} />
      </div>

      {/* Step cards */}
      <div className="space-y-4">
        {state.steps.map((step, idx) => (
          <StepCard
            key={step.id}
            step={step}
            isActive={idx === state.current_step && state.status === 'running'}
          />
        ))}
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const statusStyles = {
    idle: 'bg-muted text-muted-foreground',
    running: 'bg-primary text-primary-foreground animate-pulse',
    completed: 'bg-green-500/20 text-green-500 border border-green-500/50',
    error: 'bg-destructive/20 text-destructive border border-destructive/50',
  }

  return (
    <span className={`px-3 py-1 rounded-full text-xs font-mono uppercase ${statusStyles[status as keyof typeof statusStyles]}`}>
      {status}
    </span>
  )
}
