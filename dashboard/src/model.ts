export const controllers = ['PID','PPO','SAC','Manual'] as const
export const tasks = ['Wave tracking','Step response','Hold position'] as const
export const defaultGains={kp:.14,ki:.015,kd:.052}
export type Gains=typeof defaultGains
export type Settings = {
  gains?:Gains
  controller: typeof controllers[number]
  task: typeof tasks[number]
  target: number
  manual: number
}
export const initial: Settings = {controller:'PID',task:'Wave tracking',target:85,manual:0}
export type Sample = {
  terms?:{p:number,i:number,d:number}
  t:number
  position:number
  velocity:number
  target:number
  angle:number
  action:number
  reward:number
  impulse:number
  controller:Settings['controller']
  task:Settings['task']
}
export const hz = 50
export const limit = 150
const clamp = (x:number,max:number) => Math.max(-max,Math.min(x,max))

export interface SampleSource {
  step(settings:Settings, impulse?:number):Sample
}

// Deterministic preview only. Gains for the two policy slots are illustrative.
export class Demo implements SampleSource {
  private tick = 0
  private x = -48
  private v = 0
  private angle = 0
  private integral = 0
  private lastController?:Settings['controller']

  step({controller,task,target:amplitude,manual,gains=defaultGains}:Settings, impulse = 0):Sample {
    const t = this.tick++ / hz
    const target = amplitude * (task === 'Wave tracking' ? Math.sin(t*1.12)
      : task === 'Step response' ? (Math.floor(t/3)%2 ? -1 : 1) : 1)
    if(controller !== this.lastController) this.integral = 0
    this.lastController = controller
    this.v += impulse
    const error = target - this.x
    // Integrate near the setpoint only, to avoid windup during large moves.
    if(controller==='PID' && Math.abs(error)<15) {
      this.integral = clamp(this.integral + error/hz, 50)
    }
    const terms=controller==='PID'?{
      p:gains.kp*error,i:gains.ki*this.integral,d:-gains.kd*this.v
    }:undefined
    const demand = controller === 'Manual' ? manual
      : controller === 'PPO' ? 8 * Math.tanh((0.26*error - 0.075*this.v)/8)
      : controller === 'SAC' ? 0.18*error - 0.065*this.v
      : terms!.p+terms!.i+terms!.d
    // Positive inclination slopes down to the right. Units are mm, degrees, seconds.
    this.angle += (clamp(demand,8) - this.angle) * 0.22
    const acceleration = 7007 * Math.sin(this.angle*Math.PI/180) - 0.32*this.v
    this.v += acceleration / hz
    this.x += this.v / hz
    if(Math.abs(this.x) > limit) {
      this.x = clamp(this.x,limit)
      this.v *= -0.22
    }
    const reward = Math.exp(-Math.abs(target-this.x)/75 - Math.abs(this.angle)/30)
    return {terms,t,position:this.x,velocity:this.v,target,angle:this.angle,action:demand,reward,controller,task,impulse}
  }
}

export function preview(settings:Settings = initial, seconds=12) {
  const source = new Demo()
  const samples = Array.from({length:seconds*hz+1},()=>source.step(settings))
  return {source, samples}
}
export function csv(samples:Sample[]) {
  const header = 'source,time_s,position_mm,velocity_mm_s,target_mm,angle_deg,action_raw_deg,reward,controller,task,p_deg,i_deg,d_deg,impulse_mm_s'
  return [header,...samples.map(s=>['demo',s.t,s.position,s.velocity,s.target,s.angle,s.action,s.reward,s.controller,s.task,s.terms?.p,s.terms?.i,s.terms?.d,s.impulse].join(','))].join('\n')
}
