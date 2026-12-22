self.addEventListener('notificationclick',e=>{
 e.notification.close()
 const url=new URL(e.notification.tag==='clinic-request'?'staff.html':'./',self.registration.scope)
 e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(tabs=>{
  const tab=tabs.find(t=>t.url.split('#')[0]===url.href&&!t.url.includes('#training'))
  return tab?tab.focus():clients.openWindow(url.href)
 }))
})
