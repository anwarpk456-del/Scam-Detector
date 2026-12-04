import type {
  CallerClassification,
  CallerRecommendedAction,
  CallerCommunityVotes,
  VerdictType,
} from '../utils/scamEngine';

export interface LiveRadarEvent {
  id: string;
  kind: 'report' | 'caller_vote' | 'phishing_url' | 'bkash_alert';
  titleBn: string;
  subtitleBn: string;
  categoryBn: string;
  severity: 'critical' | 'high' | 'medium' | 'safe';
  timestampIso: string;
}

export interface LiveIncomingCallEvent {
  eventId: string;
  phoneHash: string;
  maskedPhone: string;
  normalizedLocal: string;
  operatorBn: string;
  countryBn: string;
  resolvedDisplayNameBn: string;
  callerBadgeBn: string;
  callerClass: CallerClassification;
  callerClassLabelBn: string;
  recommendedAction: CallerRecommendedAction;
  recommendedActionBn: string;
  confidencePct: number;
  riskScore: number;
  riskScore10: number;
  verdict: VerdictType;
  reportCount: number;
  communityVotes: CallerCommunityVotes;
  timestampIso: string;
}

export interface RealtimeStateSnapshot {
  connected: boolean;
  activeWatchers: number;
  liveEvents: LiveRadarEvent[];
  latestIncomingCall: LiveIncomingCallEvent | null;
}

type StateListener = (state: RealtimeStateSnapshot) => void;
type CallListener = (ev: LiveIncomingCallEvent) => void;

class ThreatRadarRealtimeClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private retryDelayMs = 1500;
  private stateListeners = new Set<StateListener>();
  private callListeners = new Set<CallListener>();
  private seenEventIds = new Set<string>();
  private seenCallIds = new Set<string>();
  private state: RealtimeStateSnapshot = {
    connected: false,
    activeWatchers: 1,
    liveEvents: [],
    latestIncomingCall: null,
  };

  private emitState() {
    const snap: RealtimeStateSnapshot = {
      connected: this.state.connected,
      activeWatchers: this.state.activeWatchers,
      liveEvents: [...this.state.liveEvents],
      latestIncomingCall: this.state.latestIncomingCall,
    };
    this.stateListeners.forEach((fn) => fn(snap));
  }

  public connect() {
    if (typeof window === 'undefined') return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws/threat-radar`;

    try {
      const socket = new WebSocket(url);
      this.ws = socket;

      socket.onopen = () => {
        this.retryDelayMs = 1500;
        this.state.connected = true;
        this.emitState();
      };

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data || '{}')) as {
            type?: string;
            activeWatchers?: number;
            events?: LiveRadarEvent[];
            event?: LiveRadarEvent;
            call?: LiveIncomingCallEvent;
          };

          if (msg.type === 'radar:init') {
            if (typeof msg.activeWatchers === 'number') {
              this.state.activeWatchers = Math.max(1, msg.activeWatchers);
            }
            if (Array.isArray(msg.events)) {
              const merged: LiveRadarEvent[] = [];
              for (const ev of msg.events) {
                if (ev && ev.id && !this.seenEventIds.has(ev.id)) {
                  this.seenEventIds.add(ev.id);
                }
                if (ev && ev.id) merged.push(ev);
              }
              this.state.liveEvents = merged.slice(0, 25);
            }
            this.emitState();
          } else if (msg.type === 'presence:update' && typeof msg.activeWatchers === 'number') {
            this.state.activeWatchers = Math.max(1, msg.activeWatchers);
            this.emitState();
          } else if (msg.type === 'radar:alert' && msg.event?.id) {
            if (!this.seenEventIds.has(msg.event.id)) {
              this.seenEventIds.add(msg.event.id);
              this.state.liveEvents = [msg.event, ...this.state.liveEvents].slice(0, 25);
              this.emitState();
            }
          } else if (msg.type === 'caller:incoming' && msg.call?.eventId) {
            if (!this.seenCallIds.has(msg.call.eventId)) {
              this.seenCallIds.add(msg.call.eventId);
              this.state.latestIncomingCall = msg.call;
              this.emitState();
              this.callListeners.forEach((fn) => fn(msg.call!));
            }
          }
        } catch {
          // Ignore malformed frame
        }
      };

      socket.onclose = () => {
        this.state.connected = false;
        this.ws = null;
        this.emitState();
        if (this.stateListeners.size > 0 || this.callListeners.size > 0) {
          this.scheduleReconnect();
        }
      };

      socket.onerror = () => {
        // Handled cleanly by onclose reconnect
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) return;
    const wait = this.retryDelayMs;
    this.retryDelayMs = Math.min(15000, Math.round(this.retryDelayMs * 1.6));
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, wait);
  }

  public subscribeState(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    listener({
      connected: this.state.connected,
      activeWatchers: this.state.activeWatchers,
      liveEvents: [...this.state.liveEvents],
      latestIncomingCall: this.state.latestIncomingCall,
    });
    this.connect();
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  public subscribeIncomingCalls(listener: CallListener): () => void {
    this.callListeners.add(listener);
    this.connect();
    return () => {
      this.callListeners.delete(listener);
    };
  }

  public dismissIncomingCall() {
    this.state.latestIncomingCall = null;
    this.emitState();
  }
}

export const threatRadarRealtime = new ThreatRadarRealtimeClient();

export async function broadcastLiveThreatEvent(payload: {
  kind: LiveRadarEvent['kind'];
  titleBn: string;
  subtitleBn: string;
  categoryBn: string;
  severity: LiveRadarEvent['severity'];
}): Promise<void> {
  try {
    await fetch('/api/threat-broadcast', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    // Non-blocking best-effort broadcast
  }
}
