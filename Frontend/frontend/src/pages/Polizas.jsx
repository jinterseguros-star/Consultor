import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";

function Polizas() {
  const [texto, setTexto] = useState("");
  const [resultados, setResultados] = useState([]);
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const buscar = async () => {
    try {
      setLoading(true);

      const res = await api.get(
        `/polizas/buscar?texto=${encodeURIComponent(texto)}`
      );

      setResultados(res.data.data || []);
    } catch (error) {
      console.error(error);
      alert("Error al buscar pólizas");
    } finally {
      setLoading(false);
    }
  };

  const cerrarSesion = () => {
    localStorage.removeItem("token");
    navigate("/");
  };

  return (
    <>
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>

      <div
        style={{
          minHeight: "100vh",
          padding: "20px",
          background: "linear-gradient(135deg, #0f2027, #203a43, #2c5364)",
          color: "white",
        }}
      >
        {/* BOTÓN CERRAR SESIÓN */}
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            marginBottom: "10px",
          }}
        >
          <button
            onClick={cerrarSesion}
            style={{
              background: "#d32f2f",
              color: "white",
              border: "none",
              padding: "10px 20px",
              borderRadius: "10px",
              cursor: "pointer",
              fontWeight: "bold",
            }}
          >
            Cerrar Sesión
          </button>
        </div>

        <h2 style={{ textAlign: "center" }}>
          Buscar Pólizas 🔍
        </h2>

        {/* BUSCADOR */}
        <div
          style={{
            textAlign: "center",
            marginBottom: "20px",
          }}
        >
          <input
            placeholder="Buscar por nombre, apellido, DNI o póliza..."
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                buscar();
              }
            }}
            style={{
              padding: "10px",
              borderRadius: "8px",
              border: "none",
              marginRight: "10px",
              width: "300px",
            }}
          />

          <button
            onClick={buscar}
            disabled={loading}
            style={{
              padding: "10px 20px",
              borderRadius: "20px",
              border: "none",
              background: loading ? "#777" : "#4CAF50",
              color: "white",
              cursor: loading ? "not-allowed" : "pointer",
              fontWeight: "bold",
            }}
          >
            {loading ? "Buscando..." : "Buscar"}
          </button>
        </div>

        {/* LOADING */}
        {loading && (
          <div
            style={{
              textAlign: "center",
              marginTop: "20px",
              marginBottom: "20px",
            }}
          >
            <div
              style={{
                border: "4px solid rgba(255,255,255,0.3)",
                borderTop: "4px solid #4CAF50",
                borderRadius: "50%",
                width: "50px",
                height: "50px",
                margin: "auto",
                animation: "spin 1s linear infinite",
              }}
            />

            <p
              style={{
                marginTop: "15px",
                fontSize: "16px",
                fontWeight: "bold",
              }}
            >
              Cargando pólizas...
            </p>
          </div>
        )}

        {/* RESULTADOS */}
        <div
          style={{
            maxWidth: "900px",
            margin: "auto",
          }}
        >
          {!loading &&
            resultados.map((p, index) => (
              <div
                key={index}
                style={{
                  background: "#1e1e2f",
                  padding: "25px",
                  marginBottom: "20px",
                  borderRadius: "12px",
                  boxShadow: "0 4px 15px rgba(0,0,0,0.5)",
                  transition: "transform 0.2s",
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.transform = "scale(1.02)")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.transform = "scale(1)")
                }
              >
                <h3
                  style={{
                    textAlign: "center",
                    color: "#4CAF50",
                    marginBottom: "15px",
                  }}
                >
                  {p.Compañia}
                </h3>

                <div style={{ textAlign: "left" }}>
                  <p>
                    <strong>Cliente:</strong> {p.nombre} {p.apellido}
                  </p>

                  <p>
                    <strong>DNI:</strong> {p.dni}
                  </p>

                  <p>
                    <strong>Póliza:</strong> {p.NroPoliza}
                  </p>

                  <p>
                    <strong>Cobertura:</strong> {p.Cobertura}
                  </p>

                  <p>
                    <strong>Origen:</strong> {p.Origen}
                  </p>

                  <p style={{ marginTop: "10px" }}>
                    <strong>Objeto:</strong>
                  </p>

                  <p
                    style={{
                      fontSize: "14px",
                      opacity: 0.8,
                    }}
                  >
                    {p.ObjetoAsegurado}
                  </p>

                  <p style={{ marginTop: "10px" }}>
                    <strong>Descripción:</strong>
                  </p>

                  <p
                    style={{
                      fontSize: "14px",
                      opacity: 0.8,
                    }}
                  >
                    {p.descripcionPoliza}
                  </p>
                </div>
              </div>
            ))}
        </div>
      </div>
    </>
  );
}

export default Polizas;