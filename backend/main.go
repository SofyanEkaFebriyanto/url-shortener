package main

import (
	"net/http"
	"os"
	"regexp"
	"strings"
	"url-shortener/config"
	"url-shortener/database"
	"url-shortener/handlers"
	"url-shortener/middleware"

	"github.com/gin-gonic/gin"
)

func corsMiddleware() gin.HandlerFunc {
	origin := os.Getenv("FRONTEND_ORIGIN")
	if origin == "" {
		origin = "http://localhost:5173"
	}
	return func(c *gin.Context) {
		c.Header("Access-Control-Allow-Origin", origin)
		c.Header("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
		c.Header("Access-Control-Allow-Headers", "Content-Type, Authorization")
		if c.Request.Method == http.MethodOptions {
			c.AbortWithStatus(http.StatusNoContent)
			return
		}
		c.Next()
	}
}

var slugPattern = regexp.MustCompile(`^/([A-Za-z0-9_-]+)$`)

func main() {
	cfg := config.Load()
	database.Init(cfg)

	r := gin.Default()
	r.Use(corsMiddleware())

	r.GET("/healthz", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"status": "ok"})
	})

	api := r.Group("/api")
	api.POST("/register", handlers.Register)
	api.POST("/login", handlers.Login)

	auth := api.Group("")
	auth.Use(middleware.Auth())
	auth.POST("/urls", handlers.CreateURL)
	auth.GET("/urls", handlers.ListURLs)
	auth.DELETE("/urls/:id", handlers.DeleteURL)

	// Short links live at the root (BASE_URL/<code>). They are served from
	// NoRoute instead of a /:code route so they never conflict with /api/*.
	r.NoRoute(func(c *gin.Context) {
		m := slugPattern.FindStringSubmatch(c.Request.URL.Path)
		if m == nil || strings.HasPrefix(c.Request.URL.Path, "/api") {
			c.JSON(http.StatusNotFound, gin.H{"error": "tidak ditemukan"})
			return
		}
		c.Params = gin.Params{{Key: "code", Value: m[1]}}
		handlers.Redirect(c)
	})

	if err := r.Run(":" + cfg.Port); err != nil {
		panic(err)
	}
}
