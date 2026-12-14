export function daysBetween(a:string,b:string){return (Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000;}
export function addDays(date:string,days:number){return new Date(Date.parse(date+'T00:00:00Z')+days*86400000).toISOString().slice(0,10);}
export function hotelToday(now=new Date()){return new Date(now.getTime()+3*3600000).toISOString().slice(0,10);}
