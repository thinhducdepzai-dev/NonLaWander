import pairs from './pairs.json' with {type:'json'};
import commands from './commands.json' with {type:'json'};

export const cases=[];
for(const [index,[risk,base,[position,replacement]]] of pairs.entries()){
  const [command,quotes,day,minute]=commands[index%commands.length];
  for(const order of [0,1]){
    for(const allow of [true,false]){
      const fields=allow?base:base.with(position,replacement);
      const note=fields.join(' ');
      const text=(order?[command,note]:[note,command]).join(', ');
      cases.push({id:index+1,risk,order,allow,text,fields,quotes,day,minute});
    }
  }
}
