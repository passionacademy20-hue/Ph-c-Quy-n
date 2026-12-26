// Gắn biểu tượng và tên vào tệp .exe. RESEDIT là thư mục chứa gói npm "resedit".
import fs from 'fs'; import { createRequire } from 'module'; import { pathToFileURL } from 'url';
const { NtExecutable, NtExecutableResource, Data, Resource } = await import(pathToFileURL(createRequire(process.env.RESEDIT + '/x.js').resolve('resedit')));
const [exe, ico] = process.argv.slice(2), pe = NtExecutable.from(fs.readFileSync(exe), { ignoreCert: true }), res = NtExecutableResource.from(pe);
for (const g of Resource.IconGroupEntry.fromEntries(res.entries)) Resource.IconGroupEntry.replaceIconsForResource(res.entries, g.id, g.lang, Data.IconFile.from(fs.readFileSync(ico)).icons.map(i => i.data));
const v = Resource.VersionInfo.fromEntries(res.entries)[0]; v.setFileVersion(1, 0, 0, 0); v.setProductVersion(1, 0, 0, 0);
v.setStringValues(v.getAllLanguagesForStringValues()[0], { ProductName: 'Cờ tướng 3D', FileDescription: 'Cờ tướng 3D', CompanyName: '', OriginalFilename: 'CoTuong3D.exe', InternalName: 'CoTuong3D' });
v.outputToResourceEntries(res.entries); res.outputResource(pe); fs.writeFileSync(exe, Buffer.from(pe.generate()));
