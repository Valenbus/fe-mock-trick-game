# Ejercicio Frontend

> Ejercicio de **Programación III** · Tecnicatura Universitaria en Programación, UTN FRC (2026).

## Descripcion

Este proyecto es la base de trabajo para un ejercicio practico de HTML, Tailwind CSS y JavaScript.

La aplicacion debe consumir datos desde una API local construida con `json-server` y persistir informacion usando `localStorage` y `sessionStorage`.

## Archivos base

- `index.html`
- `styles/index.css`
- `scripts/index.js`
- `db.json`
- `assets/cards/individual/`

## API local

Instalar dependencias:

```bash
npm install
```

Levantar el servidor:

```bash
npm run api
```

URL base:

```text
http://localhost:3000
```

Endpoint del mazo:

```text
http://localhost:3000/cards
```

Cada carta incluye:

- `id`
- `value`
- `suit`
- `image`

Valores posibles de `suit`:

- `ORO`
- `COPA`
- `ESPADA`
- `BASTO`

Ejemplo de consumo con `fetch`:

```js
async function obtenerCartas() {
  const respuesta = await fetch("http://localhost:3000/cards")
  const cartas = await respuesta.json()

  return cartas
}
```

## Consigna general

Desarrollar una aplicacion web del juego con el siguiente flujo general:

1. Una pantalla de presentacion con un boton para jugar.
2. Un listado de partidas en curso y partidas finalizadas.
3. Un boton para crear una nueva partida.
4. En las partidas finalizadas, mostrar unicamente el resultado.
5. Dentro de una partida, permitir jugar contra la maquina.
6. Simular el pensamiento de la maquina mediante delays.
7. Guardar y recuperar el estado de la aplicacion usando `localStorage` y `sessionStorage`.

## Consideraciones

- Consumir el mazo desde la API local.
- Resolver la interfaz con HTML y Tailwind CSS.
- Implementar la logica con JavaScript puro.
- Trabajar con el mazo de Truco de 40 cartas.
- Mantener el codigo ordenado y legible.

## Criterios generales de evaluacion

- Uso correcto de HTML, Tailwind CSS y JavaScript.
- Correcta utilizacion de `fetch` con `async` y `await`.
- Persistencia adecuada del estado.
- Resolucion funcional del flujo pedido.
- Claridad en la organizacion del codigo.
