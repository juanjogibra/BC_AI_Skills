---
name: actio-productos
description: "Productos Actio en curso (Document Dispatch, API Pack) y dónde está su contexto completo"
metadata:
  node_type: memory
  type: project
  modified: 2026-11-30T10:31:13.376Z
---

Línea de productos genéricos de Actio, creada a partir del análisis de Azure DevOps ACTIO-BCN del 26/11/2026. Contexto maestro: `{{USERPROFILE}}\OneDrive - INTEGRA\jjgonzalez\Clientes\Actio\Actio - Contexto productos.md`. Productos en la misma carpeta `Clientes\Actio\`:
- **Actio Document Dispatch** (envío masivo de documentos por email, `ABP DSP`, IDs 74350-74399): 29.1.0.3 subida a DevOps GENERAL BCN el 27/11/2026. Pendiente de pruebas en Preproduction.
- **Actio API Pack** (APIs para Power BI por la retirada de OData en BC v30, `ABP APK`, IDs 74400-74449, API `actio/apiPack/v2.0`): proyecto creado el 27/11/2026, sin objetos. Su `CLAUDE.md` tiene el estado y los pasos.
- **Actio B2B E-Invoicing** (idea B: factura electrónica B2B, recepción y estados; propuesta `ABP EIN`, IDs 74450-74499): proyecto creado el 30/11/2026, sin código. Viabilidad hecha y v1 aprobada por el usuario: estados del receptor desde BC y Cartera, canal Fichero o de prueba; el canal AEAT queda para la v2. Identidad confirmada. Sin asesor fiscal: los puntos ambiguos se hacen configurables y se documentan. Su `CLAUDE.md` tiene el estado. El usuario quiere desarrollarlo y probarlo en Preproduction con el mismo método que API Pack, si es viable.

**Why:** el usuario cambia de carpeta o sesión y quiere retomar sin perder el hilo.
**How to apply:** al hablar de productos Actio, leer primero el fichero de contexto maestro y el `CLAUDE.md` del producto. Relacionado: [[azure-devops-actio]], [[bc-rol-consultor-qa]].
