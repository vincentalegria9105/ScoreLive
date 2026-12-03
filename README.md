# ScoreLive

Aplicación Android multideporte con diseño propio inspirado en la jerarquía de información de FotMob. Incluye fútbol, baloncesto (NBA/Euroliga) y béisbol (MLB), temas configurables, idioma y seguimiento de equipos y competiciones.

## Compilar

El workflow de GitHub Actions compila una APK de depuración al subir cambios a `main` o a ramas `redesign/**`. La compilación valida sintaxis JavaScript, icono, firma y contenido del APK.

## Fuentes de datos

- Marcadores y resúmenes generales: ESPN (endpoints públicos no oficiales; cobertura y disponibilidad pueden cambiar).
- MLB: MLB StatsAPI.
- Datos avanzados de fútbol: PitchAPI mediante un proxy seguro de Cloudflare Worker. PitchAPI aporta fichas de partido, alineaciones, estadísticas, eventos, momentum, enfrentamientos y tiros cuando existe cobertura.
- Los datos ausentes se muestran como no disponibles; ScoreLive no inventa alineaciones, estadísticas ni probabilidades.

## Proxy seguro de PitchAPI (Cloudflare)

El código del Worker está en `cloudflare/worker.js`.

1. En Cloudflare, abre el Worker existente `scorelive` y elige **Editar código**.
2. Sustituye el contenido por `cloudflare/worker.js` y pulsa **Implementar**.
3. En **Configuración → Variables y secretos**, crea un secreto llamado `PITCHAPI_KEY` con la clave privada de PitchAPI.
4. Vuelve a implementar si Cloudflare lo solicita.

La clave no debe guardarse en la APK, en el repositorio ni en el almacenamiento del teléfono. La aplicación utiliza el Worker `https://scorelive.theguardians035019.workers.dev`. Si el Worker no está configurado, los marcadores de las fuentes alternativas siguen funcionando y los datos avanzados de PitchAPI no se muestran.

## Instalar

Descarga el artefacto `ScoreLive-APK` desde una ejecución completada de GitHub Actions, descomprime el ZIP e instala `app-debug.apk` en Android.
