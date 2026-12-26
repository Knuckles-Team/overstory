/**
 * The schedule calendar: the windows of the caller's schedules in one week or
 * month, and the ticks recorded in it, as Arbora serves them
 * (OVERSTORY-API-R012.10).
 */
import { useEffect, useMemo, useState } from 'react'
import { Calendar as CalendarIcon, CheckCircle2, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react'
import { ServedState } from '@/components/served/ServedState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusMessage } from '@/components/ui/status-message'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { readScheduleCalendar, type ScheduleCalendar } from '@/lib/arbora-api/schedule'
import type { ServedReply } from '@/lib/arbora-api/served'

type ViewMode = 'week' | 'month'

/** The days shown: a week from Sunday, or the calendar month. */
function rangeOf(anchor: Date, mode: ViewMode): { from: Date; to: Date } {
  if (mode === 'month') {
    return {
      from: new Date(anchor.getFullYear(), anchor.getMonth(), 1),
      to: new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1),
    }
  }
  const from = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - anchor.getDay())
  return { from, to: new Date(from.getFullYear(), from.getMonth(), from.getDate() + 7) }
}

function daysOf({ from, to }: { from: Date; to: Date }): Date[] {
  const days: Date[] = []
  for (let day = from; day < to; day = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1)) days.push(day)
  return days
}

function shifted(anchor: Date, mode: ViewMode, step: number): Date {
  if (mode === 'week') return new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + 7 * step)
  return new Date(anchor.getFullYear(), anchor.getMonth() + step, 1)
}

function Calendar({ days, calendar }: { days: Date[]; calendar: ScheduleCalendar }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-7 gap-1">
      {days.map((day) => {
        const windows = calendar.entries.filter((entry) => new Date(entry.at_ms).toDateString() === day.toDateString())
        return (
          <div key={day.toDateString()} className="border rounded-md min-h-20 p-1 space-y-0.5">
            <div
              className={
                day.toDateString() === new Date().toDateString()
                  ? 'text-xs font-bold rounded px-1 bg-primary text-primary-foreground'
                  : 'text-xs font-bold'
              }
            >
              {day.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })}
            </div>
            {windows.slice(0, 4).map((entry) => (
              <div key={`${entry.schedule_id}:${entry.at_ms}`} className="text-[10px] truncate">
                {new Date(entry.at_ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}{' '}
                {entry.schedule_id}
              </div>
            ))}
            {windows.length > 4 && <div className="text-[10px] text-muted-foreground">+{windows.length - 4} more</div>}
          </div>
        )
      })}
    </div>
  )
}

function History({ calendar }: { calendar: ScheduleCalendar }) {
  if (calendar.logs.length === 0) return <StatusMessage status="empty" label="No History Found" />
  return (
    <ul className="space-y-1">
      {calendar.logs.map((tick) => (
        <li key={`${tick.schedule_id}:${tick.at_ms}`} className="flex items-center justify-between gap-2 text-sm">
          <span className="font-medium">{tick.schedule_id}</span>
          <span className="text-muted-foreground">{new Date(tick.at_ms).toLocaleString()}</span>
          <Badge variant="outline">{tick.outcome}</Badge>
        </li>
      ))}
    </ul>
  )
}

export default function SchedulingView() {
  const [anchor, setAnchor] = useState(() => new Date())
  const [mode, setMode] = useState<ViewMode>('week')
  const [revision, setRevision] = useState(0)
  const [reply, setReply] = useState<ServedReply<ScheduleCalendar> | null>(null)
  const range = useMemo(() => rangeOf(anchor, mode), [anchor, mode])

  useEffect(() => {
    const request = new AbortController()
    setReply(null)
    void readScheduleCalendar(range.from, range.to, request.signal)
      .then((next) => {
        if (!request.signal.aborted) setReply(next)
      })
      .catch(() => undefined)
    return () => {
      request.abort()
    }
  }, [range, revision])

  const days = daysOf(range)
  const body = (ready: (calendar: ScheduleCalendar) => React.ReactNode, what: string) => {
    if (reply === null) return <StatusMessage status="loading" />
    return reply.kind === 'ready' ? ready(reply.result) : <ServedState reply={reply} what={what} />
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div className="flex items-center gap-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <CalendarIcon className="size-4 text-primary" />
              Forecast
            </CardTitle>
            <Tabs
              value={mode}
              onValueChange={(value: string) => {
                setMode(value as ViewMode)
              }}
            >
              <TabsList>
                <TabsTrigger value="week">Week</TabsTrigger>
                <TabsTrigger value="month">Month</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Previous"
              onClick={() => {
                setAnchor(shifted(anchor, mode, -1))
              }}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <span className="text-xs font-semibold min-w-36 text-center">
              {days[0].toLocaleDateString()} - {days[days.length - 1].toLocaleDateString()}
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Next"
              onClick={() => {
                setAnchor(shifted(anchor, mode, 1))
              }}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {body(
            (calendar) => (
              <Calendar days={days} calendar={calendar} />
            ),
            'Scheduled tasks',
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <CheckCircle2 className="size-4 text-primary" />
              Execution History
            </CardTitle>
            <CardDescription>Ticks recorded in the shown range</CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setRevision(revision + 1)
            }}
          >
            <RefreshCw className="size-3" />
            Refresh
          </Button>
        </CardHeader>
        <CardContent>
          {body(
            (calendar) => (
              <History calendar={calendar} />
            ),
            'Run history',
          )}
        </CardContent>
      </Card>
    </div>
  )
}
