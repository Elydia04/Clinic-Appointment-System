import { useMemo, useState } from 'react'
import { CaretLeft, CaretRight, Calendar, Clock } from '@phosphor-icons/react'
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isToday,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns'
import StatusBadge from './StatusBadge'
import { displayStatus } from '../lib/appointmentStatus'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function DayCell({ date, isCurrentMonth, isSelected, today, appointments, onSelect }) {
  const hasAppointments = appointments.length > 0
  const pendingCount = appointments.filter((a) => displayStatus(a) === 'PENDING').length
  const approvedCount = appointments.filter((a) => displayStatus(a) === 'APPROVED').length
  const otherCount = appointments.length - pendingCount - approvedCount

  return (
    <button
      type="button"
      onClick={() => onSelect?.(date)}
      disabled={!isCurrentMonth}
      aria-label={format(date, 'EEEE, MMMM d, yyyy')}
      aria-selected={isSelected}
      aria-current={today ? 'date' : undefined}
      className={`relative flex h-10 w-full flex-col items-center justify-start gap-1 rounded-xl p-1.5 transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clinic-500 disabled:cursor-default ${
        isCurrentMonth ? 'text-text' : 'text-text-muted/50'
      } ${today ? 'bg-clinic-50 ring-2 ring-clinic-200' : 'hover:bg-slate-50'} ${
        isSelected ? 'bg-clinic-600 text-white ring-2 ring-clinic-600' : ''
      } ${hasAppointments && !isSelected ? 'bg-clinic-50' : ''}`}
    >
      <span className={`text-sm font-medium ${isSelected ? 'text-white' : today ? 'text-clinic-700' : ''}`}>
        {format(date, 'd')}
      </span>
      {hasAppointments && (
        <div className="flex items-center justify-center gap-0.5">
          {pendingCount > 0 && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-label={`${pendingCount} pending`} />}
          {approvedCount > 0 && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-label={`${approvedCount} approved`} />}
          {otherCount > 0 && <span className="h-1.5 w-1.5 rounded-full bg-slate-400" aria-label={`${otherCount} other`} />}
        </div>
      )}
    </button>
  )
}

function WeekView({ selectedDate, getDayAppointments, onSelect }) {
  const weekStart = useMemo(() => startOfWeek(selectedDate || new Date()), [selectedDate])
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart])

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm" role="grid" aria-label="Week view">
      <div className="grid grid-cols-7 border-b border-border bg-slate-50">
        {weekDays.map((day, i) => (
          <div key={i} className="px-2 py-3 text-center">
            <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">{DAYS[i]}</p>
            <p className={`mt-1 text-lg font-semibold ${isToday(day) ? 'text-clinic-700' : 'text-text'}`}>
              {format(day, 'd')}
            </p>
          </div>
        ))}
      </div>
      <div className="grid min-h-[400px] grid-cols-7">
        {weekDays.map((day, dayIndex) => {
          const dayAppointments = getDayAppointments(day)
          return (
            <div key={dayIndex} className="overflow-y-auto border-r border-border p-2">
              {dayAppointments.map((appt) => (
                <button
                  key={appt.id}
                  type="button"
                  className="mb-2 w-full rounded-lg border border-clinic-200 bg-clinic-50 px-2 py-1.5 text-left text-xs transition hover:border-clinic-300"
                  onClick={() => onSelect?.(day)}
                >
                  <p className="truncate font-medium text-clinic-800">{appt.doctorName}</p>
                  <p className="flex items-center gap-1 text-clinic-700">
                    <Clock size={10} weight="bold" aria-hidden="true" />
                    {format(parseISO(appt.startsAt), 'HH:mm')}
                  </p>
                  <StatusBadge status={displayStatus(appt)} size="xs" />
                </button>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function CalendarView({ appointments, onDateSelect, selectedDate, className = '' }) {
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [viewMode, setViewMode] = useState('month')

  const monthStart = useMemo(() => startOfMonth(currentMonth), [currentMonth])
  const monthEnd = useMemo(() => endOfMonth(currentMonth), [currentMonth])
  const calendarStart = useMemo(() => startOfWeek(monthStart), [monthStart])
  const calendarEnd = useMemo(() => endOfWeek(monthEnd), [monthEnd])

  const daysInView = useMemo(() => {
    const days = []
    let day = calendarStart
    while (day <= calendarEnd) {
      days.push(new Date(day))
      day = addDays(day, 1)
    }
    return days
  }, [calendarStart, calendarEnd])

  const appointmentsByDate = useMemo(() => {
    const map = new Map()
    appointments.forEach((appt) => {
      if (!appt.startsAt) return
      const dateKey = format(parseISO(appt.startsAt), 'yyyy-MM-dd')
      if (!map.has(dateKey)) map.set(dateKey, [])
      map.get(dateKey).push(appt)
    })
    return map
  }, [appointments])

  const getDayAppointments = (date) => appointmentsByDate.get(format(date, 'yyyy-MM-dd')) || []

  const goToToday = () => {
    setCurrentMonth(new Date())
    setViewMode('month')
  }

  return (
    <div className={`rounded-2xl border border-border bg-white shadow-sm ${className}`}>
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
            className="rounded-lg p-2 text-text-muted transition hover:bg-slate-100 hover:text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-clinic-500"
            aria-label="Previous month"
          >
            <CaretLeft size={20} weight="bold" />
          </button>
          <h2 className="min-w-[160px] text-center text-lg font-semibold text-text">
            {format(currentMonth, 'MMMM yyyy')}
          </h2>
          <button
            type="button"
            onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
            className="rounded-lg p-2 text-text-muted transition hover:bg-slate-100 hover:text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-clinic-500"
            aria-label="Next month"
          >
            <CaretRight size={20} weight="bold" />
          </button>
        </div>
        <div className="flex items-center gap-2" role="group" aria-label="Calendar view">
          <button
            type="button"
            onClick={() => setViewMode('month')}
            aria-pressed={viewMode === 'month'}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${viewMode === 'month' ? 'bg-clinic-600 text-white' : 'text-text-muted hover:bg-slate-100'}`}
          >
            Month
          </button>
          <button
            type="button"
            onClick={() => setViewMode('week')}
            aria-pressed={viewMode === 'week'}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${viewMode === 'week' ? 'bg-clinic-600 text-white' : 'text-text-muted hover:bg-slate-100'}`}
          >
            Week
          </button>
          <button
            type="button"
            onClick={goToToday}
            className="rounded-lg p-2 text-text-muted transition hover:bg-slate-100 hover:text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-clinic-500"
            aria-label="Go to today"
            title="Today"
          >
            <Calendar size={20} weight="bold" />
          </button>
        </div>
      </div>

      {viewMode === 'month' && (
        <div className="px-4 pb-4">
          <div className="mb-1 grid grid-cols-7 gap-0.5">
            {DAYS.map((day) => (
              <div key={day} className="flex h-8 items-center justify-center text-xs font-semibold uppercase tracking-wide text-text-muted">
                {day}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5" role="grid" aria-label="Calendar">
            {daysInView.map((day) => (
              <div key={day.toISOString()} role="gridcell">
                <DayCell
                  date={day}
                  isCurrentMonth={day >= monthStart && day <= monthEnd}
                  isSelected={selectedDate && isSameDay(day, selectedDate)}
                  today={isToday(day)}
                  appointments={getDayAppointments(day)}
                  onSelect={onDateSelect}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {viewMode === 'week' && (
        <WeekView selectedDate={selectedDate} getDayAppointments={getDayAppointments} onSelect={onDateSelect} />
      )}

      <div className="border-t border-border px-4 pb-4 pt-3">
        <div className="flex flex-wrap items-center gap-3 text-sm text-text-muted">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-amber-500" /> Pending
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-emerald-500" /> Approved
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-slate-400" /> Other
          </span>
        </div>
      </div>
    </div>
  )
}