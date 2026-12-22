import math,random,uuid
random.seed(4); q=lambda s:"'"+s.replace("'","''")+"'"
S=[('Karol Bagh','Delhi',28.65461,77.19265,60),('Station Plaza','Balewadi, Pune',18.5696,73.77725,50),('Market Hall','Baner, Pune',18.55873,73.78795,50),('Lake View','Indiranagar, Bengaluru',12.97799,77.64118,50),('Green Row','Wai, Satara',17.95553,73.89072,100)]
N=[['Ramesh Yadav','Sunita Devi','Anil Kumar','Lakshmi N','Joseph D','Ravi Singh','Meena Rao'],['Dinesh Patil','Ganesh More','Farida Shaikh','Kiran Joshi','Bala K'],['Imran Khan','Santosh Pawar','Kavita Jadhav','Prakash Shinde','Gita Kamble','Vijay Mane'],['Asha R','Mohan Gowda','Suresh B','Rekha S','Yusuf Ali','Nitin Hegde'],['Pooja Shelar','Arjun Sutar','Thomas V','Shanti Bai','Deepak Lohar','Leela Chavan']]
out=['truncate attendance_events,attendance_days,audit_logs cascade;',"delete from users where role='employee'; delete from sites;"]
D="(now() at time zone 'Asia/Kolkata')::date"; at=lambda t,d=0:f"(({D} - {d}) + time '{t}') at time zone 'Asia/Kolkata'"
k=0
for (n,a,la,lo,r),names in zip(S,N):
    sid=str(uuid.uuid4()); out.append(f"insert into sites(id,name,address,lat,lng,radius_m) values('{sid}',{q(n)},{q(a)},{la},{lo},{r});")
    for i,nm in enumerate(names):
        k+=1; u=str(uuid.uuid4()); out.append(f"insert into users(id,role,name,phone,employee_code,site_id) values('{u}','employee',{q(nm)},'+9190000{k:05d}','OP-{k:03d}','{sid}');")
        ang=random.random()*6.28; d=random.uniform(5,min(r,55)*.85); y=la+math.sin(ang)*d/111320; x=lo+math.cos(ang)*d/(111320*math.cos(math.radians(la)))
        tin=f"0{random.choice([7,7,8])}:{random.randint(30,59) if True else 0:02d}"; tin='07:%02d'%random.randint(36,59) if i%3 else '08:0%d'%random.randint(0,9)
        for back in range(1,6):
            miss=nm=='Joseph D' and back==1
            out.append(f"insert into attendance_days(employee_id,work_date,site_id,status,check_in_at,check_in_lat,check_in_lng,check_in_accuracy_m,check_in_distance_m,check_out_at,check_out_lat,check_out_lng,check_out_accuracy_m,check_out_distance_m,worked_minutes) values('{u}',{D}-{back},'{sid}','{'MISSED_CHECKOUT' if miss else 'COMPLETED'}',{at(tin,back)},{y},{x},6,{d:.1f},"+("null,null,null,null,null,null" if miss else f"{at('17:35',back)},{y},{x},7,{d:.1f},575")+");")
        if nm in('Anil Kumar','Yusuf Ali','Leela Chavan'): continue
        done=nm=='Gita Kamble'; fake=nm=='Imran Khan'; did=str(uuid.uuid4())
        out.append(f"insert into attendance_days(id,employee_id,work_date,site_id,status,check_in_at,check_in_lat,check_in_lng,check_in_accuracy_m,check_in_distance_m,check_out_at,check_out_lat,check_out_lng,check_out_accuracy_m,check_out_distance_m,worked_minutes,flags,needs_review) values('{did}','{u}',{D},'{sid}','{'COMPLETED' if done else 'CHECKED_IN'}',{at(tin)},{y},{x},6,{d:.1f},"+(f"{at('10:50')},{y},{x},7,{d:.1f},171" if done else "null,null,null,null,null,null")+f",{'array[$$MOCK_LOCATION$$]' if fake else 'array[]::text[]'},{str(fake).lower()});")
        ev=lambda res,t,yy,xx,dd,st:out.append(f"insert into attendance_events(employee_id,attendance_day_id,work_date,type,result,server_time,device_time,lat,lng,accuracy_m,distance_m,is_mock,device_model,app_version,idempotency_key,response_status,response_body) values('{u}',{'null' if res!='ACCEPTED' else q(did)},{D},'IN','{res}',{at(t)},{at(t)},{yy},{xx},8,{dd},{str(fake).lower()},'Android phone','0.1.0','{uuid.uuid4()}',{st},'{{}}');")
        ev('ACCEPTED',tin,y,x,round(d,1),200)
        if nm=='Bala K': ev('OUTSIDE_SITE','07:31',la-38/111320,lo+62/(111320*math.cos(math.radians(la))),73,422)
print('\n'.join(out))
