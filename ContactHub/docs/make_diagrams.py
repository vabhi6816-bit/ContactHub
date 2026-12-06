import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Ellipse, Circle, FancyArrowPatch
OUT='docs/diagrams/'; NAVY='#0f4c5c'; TEAL='#0e7c86'; LIGHT='#e6f4f5'
def fig(w=9,h=4.6):
    f,a=plt.subplots(figsize=(w,h)); a.set_xlim(0,w*10); a.set_ylim(0,h*10); a.axis('off'); return f,a
def box(a,x,y,w,h,t,fc=LIGHT,ec=NAVY,fs=9,bold=True):
    a.add_patch(FancyBboxPatch((x,y),w,h,boxstyle='round,pad=0.4,rounding_size=2',fc=fc,ec=ec,lw=1.6))
    a.text(x+w/2,y+h/2,t,ha='center',va='center',fontsize=fs,fontweight='bold' if bold else 'normal',color=NAVY)
def arr(a,p,q,t='',off=(0,2),style='->'):
    a.add_patch(FancyArrowPatch(p,q,arrowstyle=style,mutation_scale=14,color=NAVY,lw=1.4))
    if t: a.text((p[0]+q[0])/2+off[0],(p[1]+q[1])/2+off[1],t,fontsize=7.5,ha='center',color='#334155')
def save(f,n): f.savefig(OUT+n,dpi=170,bbox_inches='tight',facecolor='white'); plt.close(f)

# 1 architecture
f,a=fig(9,4.4)
for i,(t,l) in enumerate([('Presentation Tier\n(Client Layer)','• index.html shell\n• style.css responsive layout\n• Forms, tables, hash routes\n• Chrome / Edge / Firefox'),
 ('Application Tier\n(Business Logic)','• DB controller (db.js)\n• Route guards in route()\n• Validation + duplicate rules\n• Trash, import / export'),
 ('Data Tier\n(Web Storage)','• localStorage: users, contacts\n• sessionStorage: active login\n• JSON stores (3NF model)\n• Browser-only persistence')]):
    x=3+i*30; box(a,x,5,26,34,'',fc='white'); a.text(x+13,34,t,ha='center',va='center',fontsize=9.5,fontweight='bold',color=TEAL)
    a.text(x+2,17,l,ha='left',va='center',fontsize=8,color='#1e293b',linespacing=1.7)
arr(a,(29.5,22),(32.5,22),'calls',(0,2.2)); arr(a,(59.5,22),(62.5,22),'read / write',(0,2.2))
a.set_title('Three-Tier Architecture - ContactHub',fontsize=11,color=NAVY,fontweight='bold'); save(f,'architecture.png')

# 2 ER
f,a=fig(9,5)
def ent(x,title,rows):
    a.add_patch(plt.Rectangle((x,1),26,42,fc='white',ec=NAVY,lw=1.6)); a.add_patch(plt.Rectangle((x,38),26,5,fc=NAVY,ec=NAVY))
    a.text(x+13,40.5,title,ha='center',va='center',color='white',fontsize=9.5,fontweight='bold')
    for i,r in enumerate(rows): a.text(x+2,35-i*3.1,r,fontsize=7.8,va='center',color='#1e293b')
ent(3,'USER',['PK user_id','name','email (UNIQUE)','salt','hash','role','joined_on'])
ent(61,'CONTACT',['PK contact_id','FK user_id','name','phone','email','grp','city','notes','is_favourite','is_trashed','created_on / updated_on'])
a.add_patch(plt.Polygon([[45,24],[51,30],[57,24],[51,18]],fc='#fff7e0',ec='#d9a400',lw=1.5)); a.text(51,24,'OWNS',ha='center',va='center',fontsize=8,fontweight='bold')
arr(a,(29,24),(45,24),'1',(0,2),'-'); arr(a,(57,24),(61,24),'M',(0,2),'-')
a.set_title('Entity-Relationship (ER) Diagram - ContactHub',fontsize=11,color=NAVY,fontweight='bold'); a.set_ylim(0,48); save(f,'er.png')

# 3 DFD0
f,a=fig(9,3.8)
box(a,3,15,18,12,'User',fc='#e5f7ec',fs=10); box(a,69,15,18,12,'Administrator',fc='#fff3d6',fs=10)
a.add_patch(Circle((45,21),14,fc=LIGHT,ec=NAVY,lw=1.6)); a.text(45,21,'0.0\nContact\nManagement\nSystem',ha='center',va='center',fontsize=8.5,fontweight='bold',color=NAVY)
arr(a,(21,24),(31,24),'register, login,\nadd / edit / delete,\nsearch, import',(0,4)); arr(a,(31,18),(21,18),'contact lists,\nstatistics, exports',(0,-6))
arr(a,(69,24),(59,24),'view users,\nremove user',(0,4)); arr(a,(59,18),(69,18),'user report,\nsystem totals',(0,-6))
a.set_title('Data Flow Diagram - Level 0 (Context)',fontsize=11,color=NAVY,fontweight='bold'); a.set_ylim(0,40); save(f,'dfd0.png')

# 4 DFD1
f,a=fig(9,6.2)
procs=[('1.0\nAuthentication',68),('2.0\nContact\nManagement',51),('3.0\nSearch &\nFilter',34),('4.0\nTrash\nHandling',17),('5.0\nImport /\nExport',0)]
for t,y in procs:
    a.add_patch(Circle((15,y+5),7.2,fc=LIGHT,ec=NAVY,lw=1.5)); a.text(15,y+5,t,ha='center',va='center',fontsize=7.2,fontweight='bold',color=NAVY)
def store(y,t): a.add_patch(plt.Rectangle((62,y),24,8,fc='white',ec=NAVY,lw=1.5)); a.text(74,y+4,t,ha='center',va='center',fontsize=8.5,fontweight='bold',color=NAVY)
store(66,'D1  Users'); store(30,'D2  Contacts'); 
arr(a,(22.2,73),(62,70)); arr(a,(22.2,56),(62,35)); arr(a,(62,34),(22.2,40)); arr(a,(22.2,22),(62,32)); arr(a,(22.2,5),(62,31))
a.set_xlim(0,90); a.set_ylim(-4,82); a.set_title('Data Flow Diagram - Level 1 (Functional Decomposition)',fontsize=11,color=NAVY,fontweight='bold'); save(f,'dfd1.png')

# 5/6 use case
def usecase(actor,items,title,name,col):
    f,a=fig(9,4.6); a.add_patch(plt.Rectangle((38,2),52,42,fc='#f4fafb',ec=NAVY,ls='--',lw=1.2))
    a.add_patch(Circle((12,32),3,fc='white',ec=col,lw=1.6)); 
    for p,q in [((12,29),(12,20)),((6,25),(18,25)),((12,20),(6,11)),((12,20),(18,11))]: a.plot([p[0],q[0]],[p[1],q[1]],color=col,lw=1.6)
    a.text(12,6,actor,ha='center',fontsize=9,fontweight='bold',color=col)
    n=len(items); ys=[41-i*(38/(n-1 if n>1 else 1)) for i in range(n)] if n>1 else [22]
    for t,y in zip(items,ys):
        a.add_patch(Ellipse((64,y),38,min(5.2,36/n+1),fc='#dff0f2',ec=NAVY,lw=1.2)); a.text(64,y,t,ha='center',va='center',fontsize=8,color=NAVY)
        a.plot([14,45],[25,y],color='#94a3b8',lw=.8)
    a.set_title(title,fontsize=11,color=NAVY,fontweight='bold'); a.set_ylim(0,48); save(f,name)
usecase('User',['Register','Login / Authenticate','Add Contact','Edit Contact','Search & Filter','Mark Favourite','Delete / Restore Contact','Import / Export','Change Password'],'ContactHub User Portal','usecase_user.png',TEAL)
usecase('Administrator',['Login / Authenticate','View All Users','Remove User','View System Statistics','Change Password'],'ContactHub Administrator Portal','usecase_admin.png','#c2680a')
print('ok')
