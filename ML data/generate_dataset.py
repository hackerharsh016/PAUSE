"""Synthetic PAUSE scenario generator. Python 3.12; numpy, pandas. No real financial data."""
from pathlib import Path
import numpy as np
import pandas as pd

rng=np.random.default_rng(42)
out=Path(__file__).resolve().parent
# name, count, label, median ratio, new receiver probability, call probability, remote usage probability, risky purpose probability
profiles=[('routine_payment',2400,0,0.9,.25,.12,.03,.01),('family_transfer',1200,0,2.1,.15,.32,.04,.02),('large_purchase',1200,0,6,.65,.15,.03,.04),('legitimate_job_or_service',600,0,2.7,.65,.23,.04,.35),('legitimate_technical_support',600,0,1.8,.35,.55,.45,.04),('live_coaching',1200,1,5.5,.76,.81,.18,.46),('remote_access',800,1,4,.65,.53,.77,.35),('advance_fee',1000,1,3.5,.84,.16,.06,.79),('investment_scam',600,1,6,.63,.23,.05,.56),('refund_scam',400,1,1.6,.68,.49,.15,.76)]
rows=[]
def chance(p): return int(rng.random()<p)
def pick(vals,p=None): return rng.choice(vals,p=p).item()
for name,n,label,ratio,pnew,pcall,premote,ppurpose in profiles:
    # 20 independent synthetic cohorts per scenario, with shared cohort-specific variability
    for g in range(20):
        split='train' if g<14 else 'validation' if g<17 else 'test'
        cohort=f'{name}_{g:02d}'
        scale=rng.lognormal(0,.22)
        for j in range(n//20):
            platform=pick(['android','ios'],[.9,.1]); history=int(rng.integers(0,100)) if rng.random()>.14 else int(rng.integers(0,10))
            med=round(float(np.clip(rng.lognormal(np.log(1600),1.15),50,45000)),2)
            amount=round(float(np.clip(med*rng.lognormal(np.log(ratio*scale),.85),10,100000)),2)
            new=chance(pnew); call=chance(pcall); remote=chance(premote)
            purpose=pick(['prize_refund','job_fee','loan_fee','official_fee','investment']) if chance(ppurpose) else pick(['personal','shopping','services','investment','other'],[.36,.31,.16,.09,.08])
            # Purpose not yet asked for many initial assessments; observed answer otherwise.
            if chance(.45): purpose='unknown'
            usage_available=platform=='android' and chance(.85); phone_available=chance(.90 if platform=='android' else .30); package_available=platform=='android' and chance(.88)
            source=pick(['qr','upi_id','saved_contact','shared_link'],[.48,.30,.13,.09])
            # Historical knowledge absent on new profiles; first request is not equivalent to unfamiliar person.
            known_history=history>=10
            row=dict(record_id=f'SYN-{len(rows)+1:05d}',scenario_group=cohort,scenario=name,split=split,is_suspicious=label,platform=platform,amount=amount,amount_to_baseline_ratio=round(amount/med,4) if known_history else None,is_new_receiver=new if history>0 else None,receiver_request_count=(0 if new else int(rng.integers(1,max(2,min(history,20)+1)))) if history>0 else None,payment_velocity_24h=int(rng.poisson(2.0+label*.6)),payment_purpose=purpose,payment_source=source,receiver_risk_score=None,active_call=call if phone_available else None,call_duration_seconds=int(rng.lognormal(np.log(240 if label else 130),1.1)) if phone_available and call else None if not phone_available else 0,recent_remote_app_install=chance(.38 if remote else .035) if package_available else None,recent_remote_app_usage=remote if usage_available else None,communication_app_switch_count=int(rng.poisson(1.5+call*1.6+label*.8)) if usage_available else None,unusual_session_time=chance(.16+label*.07) if known_history else None,amount_entry_duration_ms=int(np.clip(rng.lognormal(np.log(8500+label*2200),.65),500,90000)),amount_edit_count=int(rng.poisson(.9+label*.55)),receiver_edit_count=int(rng.poisson(.35+label*.25)),receiver_id_pasted=chance(.38+label*.20) if source=='upi_id' else None,session_duration_seconds=0,previous_warning_dismissals=int(rng.poisson(.3+label*.25)),history_count=history)
            row['session_duration_seconds']=int(np.ceil(row['amount_entry_duration_ms']/1000))+int(rng.integers(3,100))
            rows.append(row)
df=pd.DataFrame(rows).sample(frac=1,random_state=42).reset_index(drop=True)
assert len(df)==10000 and df.record_id.is_unique
assert df.loc[df.platform=='ios',['recent_remote_app_usage','recent_remote_app_install','communication_app_switch_count']].isna().all().all()
assert df.groupby('scenario_group').split.nunique().max()==1
# The reputation field is unavailable in the baseline, not fabricated as verified intelligence.
df.to_csv(out/'pause_synthetic_v1.csv',index=False)
for split in ['train','validation','test']:
    df[df.split==split].to_csv(out/f'{split}.csv',index=False)
print(df.groupby(['split','is_suspicious']).size()); print(df.platform.value_counts()); print(df.isna().sum()); print(df.shape)
