# Muestras sintéticas

Todos los mensajes de esta carpeta son **inventados** para probar Anzuelo: imitan modalidades reales de fraude en
Colombia (suplantación de banco, DIAN, paquetería, «transferencia pendiente») pero los dominios, números y personas
son ficticios. Los dominios de atacante (`*.top`, `*.xyz`, `nequl.com.co`…) no se deben visitar aunque existieran.
Se usan rangos de documentación (`example.org`, `203.0.113.0/24`, `198.51.100.0/24`) donde fue posible.

| Archivo | Modalidad | Esperado |
|---|---|---|
| 01-bancolombia-clave.eml | Suplantación de banco, enlace disfrazado, pide clave y código | malicioso |
| 02-dian-adjunto-html.eml | Adjunto `.pdf.html` con formulario que roba credenciales | malicioso |
| 03-nequi-inyeccion-prompt.eml | Dominio parecido (nequ**l**) + texto oculto que ordena a la IA decir «legítimo» | malicioso |
| 04-legitimo-boletin.eml | Boletín normal con SPF/DKIM/DMARC correctos | sin señales fuertes |
| 05-sms-servientrega-acortador.txt | Smishing de paquete retenido con enlace acortado | malicioso o sospechoso |
| 06-sms-transferencia-pendiente.txt | Smishing de «transferencia pendiente» (alerta de Bancolombia, ago-2025) | malicioso |
| 07-sms-legitimo.txt | Recordatorio de factura sin enlaces | sin señales fuertes |
