# Plan para retirar Polski Box y Tico Box

**Estado:** propuesta. **No se ejecuta nada sin la aprobación de Aarón.** Hasta entonces, Polski-Box, Tico-Box y sus repos de datos siguen intactos y en uso; Puente Box solo los lee.

## 1. Antes de retirar (checklist)

1. Usar Puente Box en paralelo al menos dos semanas: Aarón en el teléfono, la PC y el iPad; Karolina en los suyos.
2. Activar los recordatorios (README › Fase 5) y confirmar que llegan en Android, en la PC y en el iPad con la app instalada.
3. Volver a traer lo último de las apps viejas, para no perder nada de lo hecho en ellas mientras tanto (solo lectura sobre ellas):
   ```
   python3 tools/import_content.py <Polski-Box> <Tico-Box>
   python3 tools/prep.py
   python3 tools/import_data.py <polski-box-data> <tico-box-data> <puente-box-data> --informe docs/informe-importacion-final.md
   ```
   El informe debe tener los mismos conteos que las apps viejas. La importación fusiona por clave y por fecha y no pisa nada de lo hecho en Puente Box.
4. Comprobar en Puente Box: las grabaciones de los dos, las favoritas, las preguntas y las frases que agregó cada tutor.

## 2. Aviso en las apps viejas (cuando Aarón lo apruebe)

Un solo cambio en cada app vieja: una tarjeta fija arriba de «Hoy», con un botón al enlace de Puente Box. No se quita ninguna función ni dato.

- **Polski Box** (la usa Aarón; interfaz en español):
  > **Polski Box ahora es Puente Box.** Tu progreso, las grabaciones de Karolina y tus favoritas ya están ahí. [Abrir Puente Box]
- **Tico Box** (la usa Karolina; interfaz en polaco y español):
  > **Tico Box to teraz Puente Box.** Twoje postępy, nagrania Aarona i ulubione już tam są. [Otwórz Puente Box]
  > **Tico Box ahora es Puente Box.** Tu progreso, las grabaciones de Aarón y tus favoritas ya están ahí. [Abrir Puente Box]
- El botón lleva a `https://marvincg.github.io/Puente-Box/`, **sin el código de vinculación**: cada uno abre su enlace personal (o pega el código) desde su propio dispositivo.
- La página del tutor de cada app vieja muestra el mismo aviso en el idioma del tutor.

## 3. Después del aviso

1. Dejar las apps viejas en línea, de solo consulta, durante un mes.
2. Pasado el mes, si todo está bien: archivar los repos Polski-Box y Tico-Box en GitHub (Settings › General › Archive). Un repo archivado queda de solo lectura y se puede reactivar. [Guía oficial](https://docs.github.com/en/repositories/archiving-a-github-repository/archiving-repositories)
3. Los repos de datos viejos (`polski-box-data`, `tico-box-data`) se conservan privados como respaldo. No se borran.
4. Revocar los tokens viejos de Polski Box y Tico Box cuando ya nadie los use. [Guía de tokens](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens)

## 4. Vuelta atrás

Si algo falla, basta con quitar la tarjeta de aviso de la app vieja (un commit) o desarchivar el repo. Los datos viejos nunca se modificaron.
