export function dashboard(app, db, auth) {
  app.get('/api/dashboard', auth, (req,res) => {
    const role=req.user.role, uid=req.user.id;
    const global=['superadmin','organizador','observador','participante'].includes(role);
    const races=db.prepare('SELECT * FROM races ORDER BY id DESC').all().filter(r=>global||db.prepare('SELECT 1 FROM staff WHERE race=? AND uid=?').get(r.id,uid));
    const financial=['superadmin','organizador','cajero'].includes(role);
    const operational=!['observador'].includes(role);
    const items=races.map(r=>{
      const filter=role==='participante'?' AND uid=?':'';
      const args=role==='participante'?[r.id,uid]:[r.id];
      const stats=operational?db.prepare(`SELECT COUNT(*) AS runners, COALESCE(SUM(attendance='presente'),0) AS present FROM entries WHERE race=?${filter}`).get(...args):{};
      const paid=financial?db.prepare('SELECT COALESCE(SUM(p.amount),0) AS paid FROM payments p JOIN entries e ON e.id=p.entry WHERE e.race=?').get(r.id).paid:null;
      return {id:r.id,name:r.name,date:r.date,place:r.place,status:r.status,poster:r.poster,...stats,paid};
    });
    res.json({items,financial,operational});
  });
}
