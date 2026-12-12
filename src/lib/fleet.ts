export const controls = [
  ['Rented GPUs',1,100,1,50],
  ['GPUs per replica',1,8,1,1],
  ['Replies/s per replica',0.1,20,0.1,2],
  ['Peak requests/s',1,200,1,10],
  ['Daily average as % of peak',0,100,1,20],
  ['USD per GPU-hour',0.1,10,0.1,2]
] as const;

export function estimate([gpus,size,rate,peak,percent,rent]:number[]) {
  const copies = Math.floor(gpus/size);
  const needed = Math.ceil(peak/rate)+1;
  const capacity = Math.max(0,copies-1)*rate;
  const daily = gpus*rent*24;
  const demand = peak*percent/100*86400;
  const money = (n:number) => n.toLocaleString('en-US',{style:'currency',currency:'USD'});
  return {
    copies, needed, capacity, daily, demand,
    lines:[
      copies+' whole replicas, '+gpus%size+' GPUs left over.',
      'With one replica reserved, '+Number(capacity.toFixed(2))+' replies/s available at peak.',
      'Peak plus a spare needs '+needed+' replicas ('+needed*size+' GPUs).',
      'Rent for all '+gpus+' GPUs is '+money(daily)+' a day, '+money(daily*30)+' over 30 days.',
      copies<needed ? 'Below target. Increase capacity before pricing this workload.' :
      !demand ? 'No traffic. Rent still accrues.' :
      'At '+Math.round(demand).toLocaleString('en-US')+' replies/day, rent alone costs '+money(1000*daily/demand)+' per 1,000 replies.'
    ]
  }
}

export function gpuKind(i:number, [gpus,size,rate,peak]:number[]) {
  if (i >= Math.floor(gpus/size)*size) return 'extra';
  const active = Math.ceil(peak/rate)*size;
  return i < active ? 'active' : i < active+size ? 'spare' : 'extra';
}
