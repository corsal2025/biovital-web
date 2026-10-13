# Configurar envío de fichas por correo (EmailJS)

1. Crear cuenta gratis en https://www.emailjs.com (200 envíos/mes).
2. **Email Services → Add New Service → Gmail** y conectar el correo que recibirá las fichas. Copiar el **Service ID**.
3. **Email Templates → Create New Template**:
   - **To Email**: correo de Biovital que recibe las fichas.
   - **Reply To**: `{{reply_to}}`
   - **Subject**: `Nueva ficha de ingreso: {{patient_name}}`
   - **Content** (botón "Edit Content" → modo código):
     ```
     {{{record_html}}}
     ```
     Las tres llaves son obligatorias para que se vea la tabla.
   - Guardar y copiar el **Template ID**.
4. **Account → General**: copiar la **Public Key**.
5. En `index.html`, reemplazar:
   ```js
   var EMAILJS_PUBLIC_KEY = 'TU_PUBLIC_KEY';
   var EMAILJS_SERVICE_ID = 'TU_SERVICE_ID';
   var EMAILJS_TEMPLATE_ID = 'TU_TEMPLATE_ID';
   ```
6. **Account → Security**: activar "Allowed origins" con el dominio del sitio para que nadie más use la cuenta.
