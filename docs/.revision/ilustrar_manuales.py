from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from docx import Document
from docx.shared import Inches, Pt
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

ROOT=Path(__file__).resolve().parents[2]
ASSETS=ROOT/'docs/.revision/imagenes'
FONT='C:/Windows/Fonts/arial.ttf'
BOLD='C:/Windows/Fonts/arialbd.ttf'

def diagram(name,title,rows,foot):
    im=Image.new('RGB',(1500,960),'white'); dr=ImageDraw.Draw(im)
    dr.text((65,35),title,font=ImageFont.truetype(BOLD,38),fill='#15273c')
    y=125
    for i,(head,body) in enumerate(rows):
        dr.rounded_rectangle((65,y,1435,y+139),radius=16,fill='#eff4f8',outline='#bccbd7',width=2)
        dr.text((92,y+18),head,font=ImageFont.truetype(BOLD,29),fill='#17324d')
        for j,line in enumerate(body.split('\n')): dr.text((92,y+61+j*32),line,font=ImageFont.truetype(FONT,25),fill='#263445')
        if i<len(rows)-1:
            dr.line((750,y+143,750,y+169),fill='#35658b',width=4)
            dr.polygon([(740,y+160),(760,y+160),(750,y+174)],fill='#35658b')
        y+=178
    dr.text((65,865),foot,font=ImageFont.truetype(FONT,23),fill='#465565')
    im.save(ASSETS/(name+'.png'))

diagram('arquitectura','Arquitectura de Encuéntralo',[
 ('Interfaz en el navegador','React y TypeScript · páginas y componentes reutilizables\nContextos de sesión, chat, avisos, ayuda y accesibilidad'),
 ('Contratos de servicio','src/services/types.ts define operaciones asíncronas\nsrc/services/index.ts selecciona el adaptador con VITE_DATA_SOURCE'),
 ('Persistencia seleccionada','local → servicios locales y almacenamiento del navegador\nsupabase → peticiones fetch a Auth, REST y Storage'),
 ('Publicación del frontend','Vite compila la SPA en dist · Vercel sirve los archivos\nvercel.json permite abrir rutas internas mediante index.html')],
 'Esquema basado en el código · La caída de Supabase no activa automáticamente el modo local')
diagram('carpetas','Mapa del repositorio',[
 ('Presentación','src/pages · pantallas como archivos TSX\nsrc/components · layout, objetos, ayuda y ui'),
 ('Estado y utilidades','src/context · Auth, Chat, Toast, Ayuda y Accesibilidad\nsrc/types · modelos     src/lib · validaciones, imágenes, fechas y ayuda'),
 ('Acceso a datos','src/services/types.ts e index.ts · contrato y selección\nsrc/services/local y src/services/supabase · implementaciones'),
 ('Configuración y entrega','supabase · scripts SQL históricos     package.json · comandos\nvite.config.ts · compilación     vercel.json · rutas SPA')],
 'Las páginas están directamente en src/pages · Este esquema no muestra credenciales')
diagram('configuracion','Selección y configuración del entorno',[
 ('1 Elegir la fuente','Demo aislada: VITE_DATA_SOURCE=local\nEntorno conectado: VITE_DATA_SOURCE=supabase'),
 ('2 Configurar el cliente conectado','VITE_SUPABASE_URL=<URL del proyecto autorizado>\nVITE_SUPABASE_ANON_KEY=<clave pública anon del proyecto>'),
 ('3 Reiniciar o recompilar','Desarrollo: detener y ejecutar npm run dev\nDespliegue: ejecutar una nueva compilación con sus variables'),
 ('4 Comprobar antes de operar','Revisar entorno, autenticación, permisos y lectura de datos\nProbar con registros ficticios y cuentas autorizadas')],
 'Los valores entre < > son marcadores explicativos · Nunca usar service_role en el frontend')
diagram('despliegue','Secuencia de ejecución y despliegue',[
 ('1 Instalar y desarrollar','npm ci → instalar desde package-lock.json\nnpm run dev → abrir la dirección que muestra Vite'),
 ('2 Verificar y compilar','npm run lint → análisis de código\nnpm run build → comprobación TypeScript y salida dist'),
 ('3 Revisar y desplegar','npm run preview → revisar la compilación local\nVercel: comando npm run build · directorio dist · variables del entorno'),
 ('4 Comprobar la publicación','Abrir y recargar /objetos y comprobar rutas protegidas\nVerificar retorno /auth/callback y flujo con cuentas de prueba')],
 'Compilar no certifica accesibilidad ni permisos · Conservar la revisión estable para recuperación')

def insert_gallery(doc,before,title,figures,note):
    anchor=next(p for p in doc.paragraphs if p.text==before)
    nodes=[]
    h=doc.add_heading(title,2); h.paragraph_format.page_break_before=True; nodes.append(h._p)
    n=doc.add_paragraph(note); n.paragraph_format.space_after=Pt(8); nodes.append(n._p)
    for path,caption,alt in figures:
        p=doc.add_paragraph(); p.alignment=1; p.paragraph_format.space_after=Pt(4)
        p.paragraph_format.keep_with_next=True
        shape=p.add_run().add_picture(str(path),width=Inches(6.35))
        shape._inline.docPr.set('descr',alt)
        nodes.append(p._p)
        c=doc.add_paragraph(caption); c.paragraph_format.space_after=Pt(12)
        for r in c.runs: r.font.size=Pt(9)
        nodes.append(c._p)
    for node in nodes: anchor._p.addprevious(node)

u=Document(ROOT/'docs/Manual_Usuario_Encuentralo_actualizado.docx')
note='Capturas de la versión de demostración de noviembre de 2026. La ubicación de algunos accesos puede variar; siga los pasos y nombres descritos en el manual.'
groups=[
 ('2 Búsqueda y publicación','Registro e inicio de sesión',[(5,'Figura 1 Registro de una cuenta','Formulario con nombre, correo, contraseña y confirmación'),(6,'Figura 2 Acceso con correo o Google','Pantalla de inicio de sesión')]),
 ('3 Recuperación y aviso de hallazgo','Consulta y publicación de reportes',[(7,'Figura 3 Catálogo y filtros de búsqueda','Buscador, filtros de categoría y estado y tarjetas del catálogo'),(9,'Figura 4 Formulario de publicación','Tipo de reporte, aviso de privacidad y campos del objeto')]),
 ('4 Gestión y coordinación','Detalle y prueba de pertenencia',[(8,'Figura 5 Detalle de un objeto perdido','Ficha con ubicación, fecha, descripción y acceso al aviso de hallazgo'),(10,'Figura 6 Envío de una prueba de pertenencia','Ventana de solicitud con campo privado y fotografía opcional')]),
 ('5 Perfil accesibilidad y ayuda','Seguimiento de publicaciones y solicitudes',[(11,'Figura 7 Mis publicaciones y revisión de avisos','Reportes propios con acciones y cotejo de pruebas'),(12,'Figura 8 Mis solicitudes y sus resultados','Listado de solicitudes con estados y opción de cancelación')]),
 ('6 Administración y solución de problemas','Ayuda y preferencias de lectura',[(15,'Figura 9 Centro de ayuda','Buscador de ayuda y guías Perdí algo y Encontré algo'),(16,'Figura 10 Panel de accesibilidad','Ajustes de tamaño, colores y lectura de pasos')])]
for before,title,items in groups:
    insert_gallery(u,before,title,[(ASSETS/f'captura-{i:02}.png',cap,alt) for i,cap,alt in items],note)
# Imagen administrativa después de los procedimientos y antes de la tabla de incidencias.
t=u.tables[-1]
anchor=u.add_paragraph('Referencia del panel administrativo'); t._tbl.addprevious(anchor._p)
insert_gallery(u,'Referencia del panel administrativo','Panel de administración',[(ASSETS/'captura-17.png','Figura 11 Resumen de métricas y accesos de moderación','Panel de administración con métricas y pestañas de gestión')],note)
anchor._element.getparent().remove(anchor._element)
# La tabla de incidencias se mantiene junto a un título claro en una página nueva.
h=u.add_heading('Consulta rápida de problemas',2); h.paragraph_format.page_break_before=True; t._tbl.addprevious(h._p)
u.save(ROOT/'docs/Manual_Usuario_Encuentralo_ilustrado.docx')

s=Document(ROOT/'docs/Manual_Sistema_Encuentralo.docx')
insert_gallery(s,'2 Preparación e instalación','Vista de la arquitectura',[(ASSETS/'arquitectura.png','Figura 1 Capas y selección de persistencia','Diagrama de interfaz, contratos, adaptadores y publicación')],'Este esquema muestra la relación entre la interfaz, la capa de servicios y la persistencia. La fuente de datos se selecciona explícitamente mediante configuración.')
insert_gallery(s,'3 Configuración del entorno conectado','Guía visual del repositorio',[(ASSETS/'carpetas.png','Figura 2 Carpetas y archivos principales','Mapa de presentación, estado, servicios y configuración')],'Ubique cada cambio en la capa correspondiente. Los componentes consumen servicios; los detalles de persistencia pertenecen a los adaptadores.')
insert_gallery(s,'4 Datos permisos y estados','Guía visual de configuración',[(ASSETS/'configuracion.png','Figura 3 Variables y comprobación del entorno','Diagrama de selección de entorno, variables VITE y reinicio')],'Los valores de ejemplo son marcadores y no credenciales. El archivo .env.example del repositorio requiere revisar los prefijos VITE antes de usarlo con el cliente actual.')
insert_gallery(s,'6 Operación mantenimiento y recuperación','Guía visual de despliegue',[(ASSETS/'despliegue.png','Figura 4 Instalación verificación compilación y publicación','Secuencia de comandos de desarrollo y entrega en Vercel')],'Ejecute los comandos desde la raíz del proyecto. Compruebe primero el entorno de prueba y registre los resultados antes de actualizar la publicación.')
s.save(ROOT/'docs/Manual_Sistema_Encuentralo_ilustrado.docx')
print('Manuales ilustrados guardados')
