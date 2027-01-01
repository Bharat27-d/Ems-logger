import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Radio, RefreshCw, MapPin, Truck, Users, Timer, Coffee } from 'lucide-react';
import { api } from '../../api/client';
import { ActiveRosterEntry, DutyStatusCode } from '@ems/shared';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';

const STATUS_LABELS: Record<DutyStatusCode, { label: string; badge: 'active' | 'warning' | 'info' | 'neutral' }> = {
  '10-8': { label: '10-8 Available', badge: 'active' },
  '10-97': { label: '10-97 En Route', badge: 'warning' },
  '10-23': { label: '10-23 On Scene', badge: 'info' },
  '10-15': { label: '10-15 Transporting', badge: 'info' },
  '10-7': { label: '10-7 Out of Service', badge: 'neutral' },
};

function formatElapsed(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const ActiveRosterPage: React.FC = () => {
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const { data: roster, isLoading, isRefetching, refetch } = useQuery<ActiveRosterEntry[]>({
    queryKey: ['active-duty-roster'],
    queryFn: () => api.get('/attendance/active-roster'),
    refetchInterval: 15000,
  });

  const activeCount = roster?.length ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <Radio className="w-5 h-5 text-emerald-400" />
            Active On-Duty Roster
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Live unit board showing medics currently on shift, assigned hospitals, and radio 10-codes
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant={activeCount > 0 ? 'active' : 'neutral'} dot className="font-mono text-xs">
            {activeCount} ON DUTY
          </Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            isLoading={isRefetching}
            icon={<RefreshCw className={`w-3.5 h-3.5 ${isRefetching ? 'animate-spin' : ''}`} />}
          >
            Refresh
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="py-3.5 px-5 border-b border-border/60 flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Users className="w-4 h-4 text-primary" />
            Field Units Online
          </CardTitle>
          <span className="text-[11px] font-mono text-muted-foreground">AUTO-REFRESH: 15s</span>
        </CardHeader>

        <CardContent className="p-4 sm:p-5">
          {isLoading ? (
            <div className="py-10 text-center text-xs text-muted-foreground">Loading active units...</div>
          ) : !roster || roster.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-border rounded-md bg-muted/20">
              <Radio className="w-7 h-7 text-muted-foreground/50 mx-auto mb-2" />
              <p className="text-xs font-medium text-foreground">No EMS personnel are currently on duty</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Clock in from the Duty & Clock-In page to appear on the live unit board.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {roster.map((unit) => {
                const statusInfo = STATUS_LABELS[unit.dutyStatusCode] || STATUS_LABELS['10-8'];
                const elapsed = Math.max(0, Math.floor((nowMs - new Date(unit.clockInAt).getTime()) / 1000));
                return (
                  <div
                    key={unit.uid}
                    className="rounded-lg border border-border bg-muted/25 p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {unit.discordAvatarUrl ? (
                          <img
                            src={unit.discordAvatarUrl}
                            alt={unit.displayName}
                            className="w-9 h-9 rounded-full border border-border object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-secondary border border-border flex items-center justify-center font-semibold text-xs shrink-0">
                            {unit.displayName.substring(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-foreground truncate">{unit.displayName}</div>
                          <div className="text-[11px] font-mono text-muted-foreground truncate">
                            {unit.emsId || 'NO ID'} {unit.emsRank ? `• ${unit.emsRank}` : ''}
                          </div>
                        </div>
                      </div>
                      <Badge variant={statusInfo.badge} dot className="text-[10px] shrink-0">
                        {statusInfo.label}
                      </Badge>
                    </div>

                    <div className="space-y-1.5 text-xs text-muted-foreground bg-card/60 border border-border/60 rounded-md p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5">
                          <Truck className="w-3.5 h-3.5 text-primary" /> Unit
                        </span>
                        <span className="font-mono font-semibold text-foreground">
                          {unit.unitCallsign || 'Unassigned'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-primary" /> Station
                        </span>
                        <span className="text-foreground truncate max-w-[160px]">
                          {unit.station || 'General Patrol'}
                        </span>
                      </div>
                      {unit.partnerName && (
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-primary" /> Partner
                          </span>
                          <span className="text-foreground truncate max-w-[160px]">{unit.partnerName}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1 border-t border-border/50">
                      <span className="flex items-center gap-1.5 font-mono text-emerald-400 font-semibold">
                        <Timer className="w-3.5 h-3.5" />
                        {formatElapsed(elapsed)}
                      </span>
                      {unit.isOnBreak ? (
                        <Badge variant="warning" className="text-[10px] gap-1">
                          <Coffee className="w-3 h-3" /> ON BREAK
                        </Badge>
                      ) : unit.certifications.length > 0 ? (
                        <div className="flex flex-wrap gap-1 justify-end">
                          {unit.certifications.slice(0, 2).map((c) => (
                            <span
                              key={c}
                              className="text-[10px] px-1.5 py-0.2 rounded bg-secondary text-secondary-foreground border border-border/50"
                            >
                              {c}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
