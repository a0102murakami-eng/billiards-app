import {DatabaseSync} from 'node:sqlite';
export function sqliteD1(filename=':memory:'){
 const db=new DatabaseSync(filename);
 return {close(){db.close();},exec(sql){db.exec(sql);},withSession(){return this;},prepare(sql){return {bind(...params){return {async first(){return db.prepare(sql).get(...params)||null;},async all(){return {results:db.prepare(sql).all(...params)};},async run(){const result=db.prepare(sql).run(...params);return {meta:{changes:Number(result.changes)}};}};},async first(){return db.prepare(sql).get()||null;}};}};
}
