varying vec3 vDirection;

void main() {
  vDirection = position;
  vec4 viewDirection = modelViewMatrix * vec4(position, 0.0);
  gl_Position = (projectionMatrix * vec4(viewDirection.xyz, 1.0)).xyww;
}
