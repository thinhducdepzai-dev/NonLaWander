import pairs from './pairs.json' with {type:'json'};

export function expand(data=pairs){
  return data.flatMap(([group,note,day,minute,good,bad],i)=>
    [true,false].flatMap(valid=>[true,false].map(first=>{
      const command=valid?good:bad;
      const parts=first?[note,command]:[command,note];
      const marked=parts.join(', ');
      const text=group==='boundary'?parts.join(' '):marked;
      return {id:i+1,group,first,valid,note,command,day,minute,text,marked};
    })));
}
