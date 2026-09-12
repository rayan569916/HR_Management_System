FROM maven:3.9.6-eclipse-temurin-21-alpine AS build
WORKDIR /app
COPY pom.xml .
RUN mvn dependency:go-offline -B
COPY src ./src
RUN mvn clean package -DskipTests

# Switch runtime to Debian slim — Alpine has no LibreOffice package
FROM eclipse-temurin:21-jre-jammy
WORKDIR /app

# Install LibreOffice (Writer) + fonts needed for Word template rendering
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
        libreoffice-writer \
        libreoffice-java-common \
        fonts-dejavu \
        fonts-liberation \
        fontconfig \
    && rm -rf /var/lib/apt/lists/*

COPY --from=build /app/target/*.jar app.jar
EXPOSE 8081
ENTRYPOINT ["java", "-jar", "app.jar"]
