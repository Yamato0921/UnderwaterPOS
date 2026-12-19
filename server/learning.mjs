import {db,demand} from './db.mjs'
import {team} from './panel.mjs'
import {guides} from '../app/guides.js'

const topics=new Set(['seen','tour','disabled','setupHidden','hintsOff',...guides.map(x=>'guide.'+x.id),
 ...['business','catalog','tables','team','sale'].map(id=>'skip.'+id),
 ...['sale','mix','split','round','correct','cash'].map(id=>'practice.'+id)])
export function learning(user,change){
 const {id,shop}=user
 if(change){
  const {topic,value}=change
  demand(topics.has(topic)&&Number.isInteger(value)&&value>=0&&value<=(topic==='tour'||topic.startsWith('practice.')?24:1),'Revisa el paso de la guía.')
  db.prepare('INSERT INTO learning(account,shop,topic,value) VALUES(?,?,?,?) ON CONFLICT(account,shop,topic) DO UPDATE SET value=excluded.value').run(id,shop,topic,value)
  return {ok:true}
 }
 const progress=Object.fromEntries(db.prepare('SELECT topic,value FROM learning WHERE account=? AND shop=?').all(id,shop).map(x=>[x.topic,x.value]))
 if(user.role!=='admin')return {progress}
 const {sent,members}=team(user)
 return {progress,hasTeam:sent.length>0||members.some(m=>!m.owner&&m.active)}
}