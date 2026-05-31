import { Brain, AlertTriangle, Check, X, ShieldAlert, Sparkles, History } from 'lucide-react';
import type { AlertEvent } from '../utils/optimizer';

interface AgentPanelProps {
  alerts: AlertEvent[];
  currentBlock: number;
  onApproveAction: (alertId: string) => void;
  onRejectAction: (alertId: string) => void;
}

export const AgentPanel: React.FC<AgentPanelProps> = ({
  alerts,
  currentBlock,
  onApproveAction,
  onRejectAction,
}) => {
  // Sort alerts with active/unhandled first, then by block descending
  const sortedAlerts = [...alerts].sort((a, b) => {
    if (a.actionRequired && !b.actionRequired) return -1;
    if (!a.actionRequired && b.actionRequired) return 1;
    return b.block - a.block;
  });

  return (
    <div className="glass-card agent-card fade-in">
      <div className="section-header">
        <h3>
          <Brain className="pulse-icon" style={{ color: 'var(--primary)' }} />
          AI Market Copilot
        </h3>
        <span className="lock-indicator open" style={{ fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
          <Sparkles size={10} /> Live Awareness
        </span>
      </div>

      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: '1.4', marginBottom: '10px' }}>
        Monitoring demand forecasts, outages, transmission constraints, and pricing curves to optimize real-time dispatch.
      </div>

      <div className="alert-list">
        {sortedAlerts.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
            <ShieldAlert size={36} style={{ opacity: 0.3, marginBottom: '8px' }} />
            <p>Situational awareness clear.</p>
            <p style={{ fontSize: '0.75rem' }}>No active shortage, surplus, or constraint alerts.</p>
          </div>
        ) : (
          sortedAlerts.map(alert => (
            <div key={alert.id} className={`alert-item ${alert.type}`}>
              <div className="alert-header">
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 'bold' }}>
                  {alert.type === 'critical' ? <ShieldAlert size={14} /> : <AlertTriangle size={14} />}
                  Block T{alert.block} - {alert.type.toUpperCase()}
                </span>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                  Active Block: T{currentBlock}
                </span>
              </div>
              <div className="alert-message">{alert.message}</div>

              {alert.actionRequired && alert.actionDetails && (
                <div style={{
                  backgroundColor: 'rgba(0,0,0,0.03)',
                  border: '1px solid var(--border-card)',
                  borderRadius: 'var(--border-radius-sm)',
                  padding: '10px',
                  marginTop: '8px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px'
                }}>
                  <div style={{ fontWeight: '600', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Sparkles size={12} style={{ color: 'var(--primary)' }} />
                    Optimization Recommendation:
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    Cheapest path to cover the <span style={{ color: 'var(--accent-rose)', fontWeight: 'bold' }}>{alert.actionDetails.solarLoss} MW</span> deficit:
                  </div>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem', fontWeight: '600', padding: '4px 0' }}>
                    <span style={{ color: 'var(--accent-emerald)' }}>
                      Buy from {alert.actionDetails.recommendedBuyMarket.toUpperCase()}
                    </span>
                    <span>@{alert.actionDetails.recommendedCost.toFixed(2)} Rs/unit</span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)', borderTop: '1px dashed var(--border-card)', paddingTop: '6px' }}>
                    <span>Alternative Market Cost:</span>
                    <span>{alert.actionDetails.alternativeCost.toFixed(2)} Rs/unit</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: '600', color: 'var(--accent-emerald)' }}>
                    <span>Net Cost Savings:</span>
                    <span>
                      {((alert.actionDetails.alternativeCost - alert.actionDetails.recommendedCost) * alert.actionDetails.solarLoss * 0.25 * 1000).toLocaleString('en-IN', { maximumFractionDigits: 0 })} Rs (Savings/block)
                    </span>
                  </div>

                  <div className="alert-actions">
                    <button
                      className="btn btn-primary"
                      onClick={() => onApproveAction(alert.id)}
                      style={{ padding: '6px 12px', fontSize: '0.8rem', flex: 1, justifyContent: 'center' }}
                    >
                      <Check size={14} /> Approve and Buy
                    </button>
                    <button
                      className="btn btn-secondary"
                      onClick={() => onRejectAction(alert.id)}
                      style={{ padding: '6px 12px', fontSize: '0.8rem', flex: 1, justifyContent: 'center' }}
                    >
                      <X size={14} /> Decline
                    </button>
                  </div>
                </div>
              )}

              {alert.approved && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  color: 'var(--accent-emerald)',
                  fontWeight: '600',
                  fontSize: '0.8rem',
                  marginTop: '4px',
                  backgroundColor: 'rgba(16, 185, 129, 0.08)',
                  padding: '6px 10px',
                  borderRadius: '4px',
                  border: '1px solid rgba(16, 185, 129, 0.2)'
                }}>
                  <Check size={14} />
                  Approved. Cost optimization applied to block dispatch.
                </div>
              )}

              {!alert.actionRequired && !alert.approved && alert.type === 'critical' && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  color: 'var(--accent-rose)',
                  fontWeight: '600',
                  fontSize: '0.8rem',
                  marginTop: '4px',
                  backgroundColor: 'rgba(239, 68, 68, 0.08)',
                  padding: '6px 10px',
                  borderRadius: '4px',
                  border: '1px solid rgba(239, 68, 68, 0.2)'
                }}>
                  <X size={14} />
                  Outage unresolved. Deficit covered by high-cost load-shedding fallback.
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <div style={{ marginTop: 'auto', borderTop: '1px solid var(--border-card)', paddingTop: '15px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '8px', fontWeight: 'bold' }}>
          <History size={12} />
          Operational Audit Log
        </div>
        <div style={{
          backgroundColor: 'rgba(0,0,0,0.02)',
          borderRadius: 'var(--border-radius-sm)',
          padding: '8px',
          maxHeight: '110px',
          overflowY: 'auto',
          fontSize: '0.75rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
          lineHeight: '1.4'
        }}>
          {alerts.filter(a => !a.actionRequired).map(log => (
            <div key={log.id} style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)' }}>
              <span>• {log.message.slice(0, 48)}...</span>
              <span style={{ fontStyle: 'italic' }}>Block T{log.block}</span>
            </div>
          ))}
          {alerts.length === 0 && (
            <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>Audit log empty.</span>
          )}
        </div>
      </div>
    </div>
  );
};
