// Shared display and filter helpers. Never substitute zero for an unavailable aggregate.
export function metric(value:unknown):string|null {
  if(typeof value==='bigint') return value.toString();
  if(typeof value==='number' && Number.isSafeInteger(value)) return String(value);
  if(typeof value==='string' && /^-?\d+$/.test(value)) return BigInt(value).toString();
  return null;
}
export function metricLabel(value:unknown,unit=''):string {
  const normalized=metric(value);
  return normalized===null?'—':BigInt(normalized).toLocaleString('ko-KR')+unit;
}
export function aggregate<K extends string>(row:Record<string,unknown>|undefined,keys:readonly K[]):Record<K,string>|null {
  if(!row)return null;
  const result={} as Record<K,string>;
  for(const key of keys){const v=metric(row[key]);if(v===null)return null;result[key]=v;}
  return result;
}
export const memberKeys=['total','new_week','creators','businesses','business_pending','business_approved','unregistered'] as const;
export const campaignKeys=['total','open','pending','approved','rejected','legacy'] as const;
export const applicationKeys=['total','new_week','pending','selected','requested','confirmed','visited','submitted','revision','complete','not_selected','cancelled'] as const;
export const reviewKeys=['pending','duplicate','legacy'] as const;
export const pointKeys=['reward','reversal','net_balance','positive_balance','negative_balance'] as const;
export const withdrawalKeys=['pending','approved','pending_points','approved_points','paid','paid_krw','rejected'] as const;
export const applicationStatuses=['all','pending','selected','requested','confirmed','visited','submitted','revision','complete','not_selected','cancelled'] as const;
export const campaignFilters=['all','open','pending','approved','rejected','legacy'] as const;
export function safeFilter<T extends string>(raw:unknown,allowed:readonly T[],fallback:T):T {
  return typeof raw==='string'&&allowed.includes(raw as T)?raw as T:fallback;
}
export function safePage(raw:unknown):number{
  if(typeof raw!=='string'||!/^\d{1,6}$/.test(raw))return 1;
  return Math.min(100000,Math.max(1,Number(raw)));
}
